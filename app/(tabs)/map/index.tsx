import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import BottomSheet from '@gorhom/bottom-sheet';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { JumpingEmblem } from '@/components/brand/JumpingEmblem';
import { ListingDetailSheet, type ListingDetailSheetRef } from '@/components/listing/ListingDetailSheet';
import { CityButton } from '@/components/map/CityButton';
import { CurrencyToggle } from '@/components/map/CurrencyToggle';
import { DrawAreaButton } from '@/components/map/DrawAreaButton';
import { DrawnAreaPlaces } from '@/components/map/DrawnAreaPlaces';
import { FilterButton } from '@/components/map/FilterButton';
import { FilterSheet } from '@/components/map/FilterSheet';
import { FIRST_LISTER_THRESHOLD, FirstListerInvite } from '@/components/map/FirstListerInvite';
import { MapListingCarousel, MAP_LISTING_CAROUSEL_HEIGHT, mapListingCarouselBottomOffset } from '@/components/map/MapListingCarousel';
import { MapNoResultsOverlay } from '@/components/map/MapNoResultsOverlay';
import { MapView, type MapViewRef } from '@/components/map/MapView';
import { MapZoomControls } from '@/components/map/MapZoomControls';
import { PenDrawOverlay } from '@/components/map/PenDrawOverlay';
import { PlaceSearchButton, type AddressPlace } from '@/components/map/PlaceSearch';
import { SaveSearchControl } from '@/components/savedSearches/SaveSearchControl';
import { AppText } from '@/components/ui/AppText';
import { FrostedView } from '@/components/ui/FrostedView';
import { CITIES, cityAtPoint, cityOfListing, type CityId } from '@/lib/cities';
import {
  FILTER_TOOLTIP_KEY,
  LISTING_MAP_FOCUS_ZOOM,
} from '@/lib/constants';
import { useDisplayCurrency } from '@/lib/context/DisplayCurrencyContext';
import { useListingsCache } from '@/lib/context/ListingsContext';
import { useMapFocus } from '@/lib/context/MapFocusContext';
import { fixedColors } from '@/lib/design/colors';
import { radius } from '@/lib/design/radius';
import { spacing } from '@/lib/design/spacing';
import { countActiveFilters, filtersToRevealListing, resetAreaSearch, resetSearchFiltersPreservingArea, shouldShowDistrictMarketStats } from '@/lib/filters';
import { onValueMoment } from '@/lib/growth/ratingPrompt';
import { useLastSearchSync } from '@/lib/hooks/useLastSearchSync';
import { useSheetOverlay } from '@/lib/hooks/useSheetOverlay';
import { buildFiltersForMapArea } from '@/lib/map/areaFilter';
import { mapOverlayTop } from '@/lib/mapChrome';
import { buildDistrictMarketLabelForCategory } from '@/lib/market/tashkentDistrictMarket';
import { zoomForPlace, type Place } from '@/lib/search/placeIndex';
import { DEFAULT_FILTERS, type ListingCategory, type ListingFilters, type ListingType, type MapAreaPolygon } from '@/types';

const INVITE_DISMISSED_KEY = 'reyeltor.firstListerInviteDismissedAt';

export default function MapScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    postedListingId?: string;
    postedLat?: string;
    postedLng?: string;
    postedCategory?: ListingCategory;
    postedType?: ListingType;
    postedDistrict?: string;
    postedFirst?: string;
    /** Set once by onboarding: the goal the person picked (or 'browse'). */
    welcomeGoal?: string;
  }>();
  const insets = useSafeAreaInsets();
  const controlsTop = mapOverlayTop(insets);
  const sheetRef = useRef<BottomSheet>(null);
  const mapRef = useRef<MapViewRef>(null);
  const detailRef = useRef<ListingDetailSheetRef>(null);
  const { filters, setFilters, resetFilters, mapPoints, regionalMapPoints, allListings, filteredListings, usdRate, loading, loadListingsIfNeeded, liveFetchFailed, refetch, city, setCity, cityReady, showSamples, setShowSamples, realListingCount } = useListingsCache();
  const [inviteDismissed, setInviteDismissed] = useState(false);
  // Closing the thin-city card is remembered for 7 days.
  useEffect(() => {
    void AsyncStorage.getItem(INVITE_DISMISSED_KEY)
      .then((raw) => {
        if (raw && Date.now() - Number(raw) < 7 * 86_400_000) setInviteDismissed(true);
      })
      .catch(() => undefined);
  }, []);
  const dismissInvite = useCallback(() => {
    setInviteDismissed(true);
    void AsyncStorage.setItem(INVITE_DISMISSED_KEY, String(Date.now())).catch(() => undefined);
  }, []);
  // New listings matching the latest map search are pushed (Favorites → Searches shows it).
  useLastSearchSync();

  // Lazy-load listings when map screen mounts
  useEffect(() => {
    loadListingsIfNeeded();
  }, [loadListingsIfNeeded]);
  const { displayCurrency } = useDisplayCurrency();
  const { focusVersion, consumeFocus } = useMapFocus();
  const [draftFilters, setDraftFilters] = useState(filters);
  const [showTooltip, setShowTooltip] = useState(false);
  const [drawMode, setDrawMode] = useState(false);
  const [, setDrawArea] = useState<MapAreaPolygon | null>(filters.mapArea);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [filterSheetMounted, setFilterSheetMounted] = useState(false);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [neighborhoodOpen, setNeighborhoodOpen] = useState(false);
  const [focusedListingId, setFocusedListingId] = useState<string | null>(null);
  const [postSuccessVisible, setPostSuccessVisible] = useState(false);
  const [postSuccessFirst, setPostSuccessFirst] = useState(false);
  const [welcomeGoal, setWelcomeGoal] = useState<string | null>(null);
  const welcomeHandledRef = useRef(false);
  // After a filter change, show the real number of matches for a moment (design doc: Motion).
  const [countFlash, setCountFlash] = useState<number | null>(null);
  const lastFiltersKeyRef = useRef<string | null>(null);
  const postSuccessHandledRef = useRef<string | null>(null);
  // OPTIMIZATION #7: Debounce filter changes to avoid excessive re-renders during slider drags
  const filterChangeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingFilterChangeRef = useRef<ListingFilters | null>(null);
  const mapChromeHidden = filterSheetOpen || neighborhoodOpen;
  useSheetOverlay('map-sheets', neighborhoodOpen);
  const filterCount = countActiveFilters(filters);
  const showDistrictMarketStats = shouldShowDistrictMarketStats(filters);
  const showMapMarkers = mapPoints.length > 0 && !filterSheetOpen && !detailSheetOpen && !drawMode;
  const showListingCarousel = !drawMode && !detailSheetOpen && !neighborhoodOpen;
  const carouselBottom = mapListingCarouselBottomOffset(insets.bottom);
  const sheetsAboveCarousel = filterSheetOpen;
  const showNoResults = !loading && filteredListings.length === 0 && showListingCarousel;
  const showZoomControls = !mapChromeHidden && !drawMode && !detailSheetOpen;
  const zoomControlsBottom =
    carouselBottom + (showListingCarousel ? MAP_LISTING_CAROUSEL_HEIGHT + spacing.sm : spacing.md);

  const focusedListing = useMemo(() => {
    if (!focusedListingId) return null;
    const listing = allListings.find((item) => item.id === focusedListingId);
    if (!listing) return null;
    return {
      id: listing.id,
      lat: listing.lat,
      lng: listing.lng,
      price: listing.price,
      featured: listing.is_featured,
      celebrate: postSuccessFirst && postSuccessVisible,
    };
  }, [focusedListingId, allListings, postSuccessFirst, postSuccessVisible]);

  const openListingDetail = useCallback(
    (id: string) => {
      sheetRef.current?.close();
      const listing = allListings.find((item) => item.id === id);
      if (listing) {
        const listingCity = cityOfListing(listing);
        if (listingCity !== city) setCity(listingCity);
        setFocusedListingId(id);
        mapRef.current?.flyToCoverage({
          latitude: listing.lat,
          longitude: listing.lng,
          zoom: LISTING_MAP_FOCUS_ZOOM,
        });
      }
      detailRef.current?.open(id);
    },
    [allListings, city, setCity],
  );

  useEffect(() => {
    setDrawArea(filters.mapArea);
  }, [filters.mapArea]);

  useEffect(() => {
    AsyncStorage.getItem(FILTER_TOOLTIP_KEY).then((v) => {
      if (!v) setShowTooltip(true);
    });
  }, []);

  const lastCityRef = useRef<CityId | null>(null);
  const skipCityFlyRef = useRef(false);

  useEffect(() => {
    const target = consumeFocus();
    if (!target) return;

    detailRef.current?.close();
    // A listing opened from favorites or a link may be in another city: show that city.
    const targetCity = cityAtPoint(target.lat, target.lng);
    if (targetCity && targetCity !== city) {
      skipCityFlyRef.current = true;
      setCity(targetCity);
    }
    setFocusedListingId(target.listingId);
    mapRef.current?.flyToCoverage({
      latitude: target.lat,
      longitude: target.lng,
      zoom: LISTING_MAP_FOCUS_ZOOM,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs per focus request only
  }, [focusVersion, consumeFocus]);

  // After drawing with the pen, list the districts / mahallas / kvartals / massivs the shape covers.
  const [showDrawnPlaces, setShowDrawnPlaces] = useState(false);

  // A place picked in the search: go there (switching city if needed) and say where we are.
  const [placeFlash, setPlaceFlash] = useState<Place | AddressPlace | null>(null);
  const handlePlacePick = useCallback(
    (place: Place | AddressPlace) => {
      detailRef.current?.close();
      if (place.city !== city) {
        skipCityFlyRef.current = true;
        setCity(place.city);
      }
      setFocusedListingId(null);
      mapRef.current?.flyToCoverage({
        latitude: place.lat,
        longitude: place.lng,
        zoom: place.kind === 'address' ? 17 : zoomForPlace(place.kind),
      });
      setPlaceFlash(place);
    },
    [city, setCity],
  );
  useEffect(() => {
    if (!placeFlash) return;
    const timer = setTimeout(() => setPlaceFlash(null), 9000);
    return () => clearTimeout(timer);
  }, [placeFlash]);
  const showOnlyHere = useCallback(() => {
    if (!placeFlash) return;
    if (placeFlash.kind === 'district') setFilters({ ...filters, districts: [placeFlash.name] });
    else if (placeFlash.kind === 'area') setFilters({ ...filters, areas: [placeFlash.name] });
    setPlaceFlash(null);
  }, [placeFlash, filters, setFilters]);

  // Switching city moves the map there (unless a listing in that city is being shown).
  useEffect(() => {
    if (!cityReady) return;
    if (lastCityRef.current === null) {
      lastCityRef.current = city;
      return;
    }
    if (lastCityRef.current === city) return;
    lastCityRef.current = city;
    if (skipCityFlyRef.current) {
      skipCityFlyRef.current = false;
      return;
    }
    setFocusedListingId(null);
    mapRef.current?.flyToCoverage(CITIES[city].center);
  }, [city, cityReady]);

  useEffect(() => {
    const key = JSON.stringify(filters);
    if (lastFiltersKeyRef.current === null || loading) {
      lastFiltersKeyRef.current = key;
      return;
    }
    if (lastFiltersKeyRef.current === key) return;
    lastFiltersKeyRef.current = key;
    setCountFlash(filteredListings.length);
    const timer = setTimeout(() => setCountFlash(null), 2500);
    return () => clearTimeout(timer);
  }, [filters, filteredListings.length, loading]);

  // First arrival from onboarding: say how many listings match their goal (real count),
  // or offer agents/owners their first listing. Shown once, never blocks the map.
  useEffect(() => {
    if (welcomeHandledRef.current || !params.welcomeGoal || loading) return;
    welcomeHandledRef.current = true;
    setWelcomeGoal(params.welcomeGoal);
    router.setParams({ welcomeGoal: undefined });
    if (params.welcomeGoal === 'realtor') return; // the post card stays until dismissed
    const timer = setTimeout(() => setWelcomeGoal(null), 6000);
    return () => clearTimeout(timer);
  }, [loading, params.welcomeGoal, router]);

  useEffect(() => {
    const listingId = params.postedListingId;
    const lat = params.postedLat ? Number(params.postedLat) : NaN;
    const lng = params.postedLng ? Number(params.postedLng) : NaN;
    if (!listingId || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (postSuccessHandledRef.current === listingId) return;
    postSuccessHandledRef.current = listingId;

    const listing = allListings.find((item) => item.id === listingId);
    const revealTarget =
      listing ??
      (params.postedCategory && params.postedDistrict
        ? {
            category: params.postedCategory,
            type: params.postedType ?? 'rent',
            lat,
            lng,
            district: params.postedDistrict,
          }
        : null);

    if (revealTarget) {
      setFilters(filtersToRevealListing(filters, revealTarget));
    }
    const postedCity = cityAtPoint(lat, lng);
    if (postedCity && postedCity !== city) {
      skipCityFlyRef.current = true;
      setCity(postedCity);
    }

    setFocusedListingId(listingId);
    setPostSuccessFirst(params.postedFirst === '1');
    // First listing live = a value moment; ask (maybe) only after the thank-you toast is gone.
    if (params.postedFirst === '1') void onValueMoment('first_listing_live', 7000);
    setPostSuccessVisible(true);
    mapRef.current?.flyToCoverage({
      latitude: lat,
      longitude: lng,
      zoom: LISTING_MAP_FOCUS_ZOOM,
    });

    router.setParams({
      postedListingId: undefined,
      postedLat: undefined,
      postedLng: undefined,
      postedCategory: undefined,
      postedType: undefined,
      postedDistrict: undefined,
      postedFirst: undefined,
      posted: undefined,
    });

    // The first listing gets a short thank-you, so it stays a little longer. Never blocks the map.
    const timer = setTimeout(() => setPostSuccessVisible(false), params.postedFirst === '1' ? 6000 : 4500);
    return () => clearTimeout(timer);
  }, [
    allListings,
    city,
    filters,
    params.postedCategory,
    params.postedDistrict,
    params.postedFirst,
    params.postedLat,
    params.postedListingId,
    params.postedLng,
    params.postedType,
    router,
    setCity,
    setFilters,
  ]);

  const dismissTooltip = async () => {
    setShowTooltip(false);
    await AsyncStorage.setItem(FILTER_TOOLTIP_KEY, '1');
  };

  const openFilters = useCallback(() => {
    detailRef.current?.close();
    setDraftFilters(filters);
    setFilterSheetMounted(true);
    setFilterSheetOpen(true);
    dismissTooltip();
  }, [filters]);

  const handleFilterSheetIndexChange = useCallback((index: number) => {
    setFilterSheetOpen(index >= 0);
    if (index < 0) {
      setFilterSheetMounted(false);
    }
  }, []);

  const applyFilters = useCallback(() => {
    setFilters(draftFilters);
    setDrawArea(draftFilters.mapArea);
    sheetRef.current?.close();
  }, [draftFilters, setFilters]);

  // OPTIMIZATION #7: Debounce filter changes with 300ms delay
  // This prevents excessive re-renders during slider drags (60+ times/sec → 3-4 times/sec)
  const handleFilterChange = useCallback(
    (next: ListingFilters) => {
      setDraftFilters(next);

      // Always update immediately if category changes (better UX)
      if (next.category !== filters.category) {
        if (filterChangeTimeoutRef.current) {
          clearTimeout(filterChangeTimeoutRef.current);
        }
        setFilters(next);
        pendingFilterChangeRef.current = null;
      } else {
        // For other changes, debounce to avoid excessive re-filtering during slider drags
        pendingFilterChangeRef.current = next;

        if (filterChangeTimeoutRef.current) {
          clearTimeout(filterChangeTimeoutRef.current);
        }

        filterChangeTimeoutRef.current = setTimeout(() => {
          if (pendingFilterChangeRef.current) {
            setFilters(pendingFilterChangeRef.current);
            pendingFilterChangeRef.current = null;
          }
          filterChangeTimeoutRef.current = null;
        }, 300);
      }
    },
    [filters.category, setFilters],
  );

  // Clean up timeout on unmount
  useEffect(() => {
    return () => {
      if (filterChangeTimeoutRef.current) {
        clearTimeout(filterChangeTimeoutRef.current);
      }
    };
  }, []);

  const clearFilters = useCallback(() => {
    resetFilters();
    setDraftFilters(DEFAULT_FILTERS);
    setDrawArea(null);
    setDrawMode(false);
  }, [resetFilters]);

  const toggleDrawMode = useCallback(() => {
    setDrawMode((prev) => {
      const next = !prev;
      if (next) {
        detailRef.current?.close();
        setFocusedListingId(null);
      }
      return next;
    });
    dismissTooltip();
  }, []);

  const districtDetail = useCallback(
    (district: string) => {
      if (!showDistrictMarketStats) return null;
      return buildDistrictMarketLabelForCategory(
        district,
        filters.category,
        displayCurrency,
        usdRate,
        {
          rent: t('map.avgRent'),
          sale: t('map.avgSale'),
          lease: t('map.avgLease'),
        },
      );
    },
    [showDistrictMarketStats, filters.category, displayCurrency, usdRate, t],
  );

  const handleDrawComplete = useCallback(
    (area: MapAreaPolygon) => {
      setDrawMode(false);
      setDrawArea(area);
      setShowDrawnPlaces(true);
      mapRef.current?.flyToArea(area);

      const nextFilters = buildFiltersForMapArea(filters, area);
      setFilters(nextFilters);
      setDraftFilters(nextFilters);
    },
    [filters, setFilters],
  );

  const handleDrawCancel = useCallback(() => {
    setDrawMode(false);
  }, []);

  const handleResetSearchFilters = useCallback(() => {
    const next = resetSearchFiltersPreservingArea(filters);
    setFilters(next);
    setDraftFilters(next);
  }, [filters, setFilters]);

  const handleResetAreaSearch = useCallback(() => {
    const next = resetAreaSearch(filters);
    setFilters(next);
    setDraftFilters(next);
    setDrawArea(null);
    setDrawMode(false);
    mapRef.current?.flyToCoverage(CITIES[city].regionCenter);
  }, [city, filters, setFilters]);

  const handleZoomIn = useCallback(() => {
    mapRef.current?.zoomBy(1);
  }, []);

  const handleZoomOut = useCallback(() => {
    mapRef.current?.zoomBy(-1);
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.mapLayer} pointerEvents={drawMode ? 'none' : 'auto'}>
        {cityReady ? (
        <MapView
          ref={mapRef}
          listings={mapPoints}
          regionalListings={regionalMapPoints}
          listingCategory={filters.category}
          initialCenter={CITIES[city].center}
          drawMode={drawMode}
          searchArea={filters.mapArea}
          onListingPress={openListingDetail}
          showMarkers={showMapMarkers}
          focusedListing={focusedListing}
          districtDetail={districtDetail}
        />
        ) : null}
      </View>

      {!mapChromeHidden && !drawMode ? (
        <View style={[styles.cityTop, { top: controlsTop + 4 }]} pointerEvents="box-none">
          <View style={styles.cityRow}>
            <CityButton city={city} onChange={setCity} />
            <PlaceSearchButton city={city} onPick={handlePlacePick} />
          </View>
        </View>
      ) : null}

      {!mapChromeHidden ? (
        <View style={[styles.topLeft, { top: controlsTop }]} pointerEvents={drawMode ? 'none' : 'box-none'}>
          {!drawMode ? (
            <JumpingEmblem variant="inline" size={44} jumpHeight={7} pauseMs={1400} />
          ) : null}
          <CurrencyToggle />
          <DrawAreaButton active={drawMode} onPress={toggleDrawMode} />
        </View>
      ) : null}

      {!mapChromeHidden ? (
        <View style={[styles.topRight, { top: controlsTop }]} pointerEvents={drawMode ? 'none' : 'box-none'}>
          <FilterButton count={filterCount} onPress={openFilters} />
          {!drawMode ? <SaveSearchControl filters={filters} /> : null}
        </View>
      ) : null}

      {drawMode && !mapChromeHidden ? (
        <View
          style={styles.penDrawLayer}
          pointerEvents="auto"
        >
          <PenDrawOverlay
            mapRef={mapRef}
            onComplete={handleDrawComplete}
            onCancel={handleDrawCancel}
          />
        </View>
      ) : null}

      {drawMode && !mapChromeHidden ? (
        <View style={[styles.drawHint, { top: controlsTop + 56 }]} pointerEvents="none">
          <FrostedView style={styles.drawHintInner}>
            <AppText variant="caption">{t('map.drawHint')}</AppText>
          </FrostedView>
        </View>
      ) : null}

      {showTooltip && !drawMode && !mapChromeHidden ? (
        <Pressable style={[styles.tooltip, { top: controlsTop + 52 }]} onPress={dismissTooltip}>
          <FrostedView style={styles.tooltipInner}>
            <AppText variant="caption">{t('map.filterTooltip')}</AppText>
          </FrostedView>
        </Pressable>
      ) : null}

      {postSuccessVisible && !mapChromeHidden ? (
        <View style={[styles.postSuccess, { top: controlsTop + 52 }]} pointerEvents="none">
          <FrostedView style={styles.postSuccessInner}>
            <AppText variant="caption" color="accent" style={styles.postSuccessText}>
              {t(postSuccessFirst ? 'listing.postSuccessFirst' : 'listing.postSuccess')}
            </AppText>
          </FrostedView>
        </View>
      ) : null}

      {placeFlash && !mapChromeHidden && !drawMode ? (
        <View style={styles.placePin} pointerEvents="none">
          <Ionicons name="location" size={40} color={fixedColors.red} />
        </View>
      ) : null}

      {placeFlash && !mapChromeHidden && !drawMode ? (
        <View style={[styles.postSuccess, { top: controlsTop + 52 }]} pointerEvents="box-none">
          <FrostedView style={[styles.postSuccessInner, styles.placeFlash]}>
            <AppText variant="label" numberOfLines={2} style={styles.postSuccessText}>
              {placeFlash.name}
            </AppText>
            {placeFlash.kind === 'district' || placeFlash.kind === 'area' ? (
              <Pressable accessibilityRole="button" onPress={showOnlyHere} hitSlop={8}>
                <AppText variant="caption" color="accent" style={styles.postSuccessText}>
                  {t('placeSearch.onlyHere')}
                </AppText>
              </Pressable>
            ) : null}
          </FrostedView>
        </View>
      ) : null}

      {showDrawnPlaces && filters.mapArea && !placeFlash && !mapChromeHidden && !drawMode ? (
        <View style={[styles.postCard, { top: controlsTop + 100 }]} pointerEvents="box-none">
          <DrawnAreaPlaces area={filters.mapArea} onPick={handlePlacePick} onClose={() => setShowDrawnPlaces(false)} />
        </View>
      ) : null}

      {countFlash !== null && !placeFlash && !welcomeGoal && !postSuccessVisible && !mapChromeHidden && !drawMode ? (
        <View style={[styles.postSuccess, { top: controlsTop + 52 }]} pointerEvents="none">
          <Animated.View key={countFlash} entering={FadeInDown.duration(220)} exiting={FadeOut.duration(150)}>
            <FrostedView style={styles.postSuccessInner}>
              <AppText variant="label" tabular style={styles.postSuccessText}>
                {countFlash > 0 ? t('map.resultCount', { count: countFlash }) : t('onboarding.mapWelcome.none')}
              </AppText>
            </FrostedView>
          </Animated.View>
        </View>
      ) : null}

      {welcomeGoal && welcomeGoal !== 'realtor' && !postSuccessVisible && !mapChromeHidden ? (
        <View style={[styles.postSuccess, { top: controlsTop + 52 }]} pointerEvents="none">
          <FrostedView style={styles.postSuccessInner}>
            <AppText variant="caption" style={styles.postSuccessText}>
              {filteredListings.length > 0
                ? t(`onboarding.mapWelcome.${welcomeGoal === 'rent' || welcomeGoal === 'buy' || welcomeGoal === 'investor' ? welcomeGoal : 'browse'}`, {
                    count: filteredListings.length,
                  })
                : t('onboarding.mapWelcome.none')}
            </AppText>
          </FrostedView>
        </View>
      ) : null}

      {welcomeGoal === 'realtor' && !mapChromeHidden && !drawMode ? (
        <View style={[styles.postCard, { top: controlsTop + 52 }]}>
          <FrostedView style={styles.postCardInner}>
            <View style={styles.postCardCopy}>
              <AppText variant="label">{t('onboarding.postCard.title')}</AppText>
              <AppText variant="caption" color="secondary">
                {t('onboarding.postCard.body')}
              </AppText>
            </View>
            <View style={styles.postCardActions}>
              <Pressable onPress={() => setWelcomeGoal(null)} accessibilityRole="button" hitSlop={8}>
                <AppText variant="label" color="secondary">
                  {t('onboarding.postCard.later')}
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => {
                  setWelcomeGoal(null);
                  router.push('/(tabs)/post');
                }}
                accessibilityRole="button"
                hitSlop={8}
              >
                <AppText variant="label" color="accent">
                  {t('onboarding.postCard.cta')}
                </AppText>
              </Pressable>
            </View>
          </FrostedView>
        </View>
      ) : null}

      {liveFetchFailed && !mapChromeHidden && !drawMode ? (
        <Pressable
          style={[styles.liveNotice, { bottom: zoomControlsBottom }]}
          onPress={() => void refetch()}
          accessibilityRole="button"
        >
          <FrostedView style={styles.liveNoticeInner}>
            <AppText variant="caption">{t('demo.liveUnavailable')}</AppText>
          </FrostedView>
        </Pressable>
      ) : null}

      {!liveFetchFailed && !mapChromeHidden && !drawMode && !showNoResults && !inviteDismissed && realListingCount < FIRST_LISTER_THRESHOLD ? (
        <FirstListerInvite
          style={[styles.liveNotice, { bottom: zoomControlsBottom }]}
          cityName={t(`cities.${city}`)}
          showSamples={showSamples}
          onPost={() => router.push('/(tabs)/post')}
          onToggleSamples={() => setShowSamples(!showSamples)}
          onDismiss={dismissInvite}
        />
      ) : null}

      {showZoomControls ? (
        <View style={[styles.zoomControls, { bottom: zoomControlsBottom }]} pointerEvents="box-none">
          <MapZoomControls onZoomIn={handleZoomIn} onZoomOut={handleZoomOut} />
        </View>
      ) : null}

      <View pointerEvents={drawMode ? 'none' : 'auto'}>
        <MapListingCarousel
          listings={filteredListings}
          bottomOffset={carouselBottom}
          hidden={!showListingCarousel}
          dimmed={sheetsAboveCarousel}
          onListingPress={openListingDetail}
        />
      </View>

      {showNoResults ? (
        <MapNoResultsOverlay
          listings={allListings}
          filters={filters}
          usdRate={usdRate}
          bottomOffset={carouselBottom}
          onResetFilters={handleResetSearchFilters}
          onResetArea={handleResetAreaSearch}
          onPostListing={() => router.push('/(tabs)/post')}
        />
      ) : null}

      <View style={styles.sheetLayer} pointerEvents="box-none">
        {filterSheetMounted ? (
          <FilterSheet
            ref={sheetRef}
            initialIndex={0}
            filters={draftFilters}
            onChange={handleFilterChange}
            onApply={applyFilters}
            onClear={clearFilters}
            allListings={allListings}
            onIndexChange={handleFilterSheetIndexChange}
          />
        ) : null}
        <ListingDetailSheet
          ref={detailRef}
          onIndexChange={(index) => {
            setDetailSheetOpen(index >= 0);
            if (index < 0) setFocusedListingId(null);
          }}
          onNeighborhoodIndexChange={(index) => setNeighborhoodOpen(index >= 0)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: fixedColors.splash },
  mapLayer: { flex: 1, zIndex: 0, overflow: 'hidden', backgroundColor: fixedColors.splash },
  penDrawLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
  },
  topLeft: {
    position: 'absolute',
    left: spacing.md,
    zIndex: 10,
    gap: spacing.sm,
  },
  cityTop: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 10 },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  placePin: { position: 'absolute', top: '50%', left: '50%', marginLeft: -20, marginTop: -40, zIndex: 9 },
  placeFlash: { alignItems: 'center', gap: 4 },
  topRight: {
    position: 'absolute',
    right: spacing.md,
    zIndex: 10,
    gap: spacing.sm,
  },
  drawHint: { position: 'absolute', left: spacing.md, right: spacing.md, zIndex: 11 },
  drawHintInner: { padding: spacing.sm, borderRadius: radius.md, alignSelf: 'flex-start', maxWidth: 280 },
  tooltip: { position: 'absolute', right: spacing.md + 58, zIndex: 11, maxWidth: 220 },
  tooltipInner: { padding: spacing.sm, borderRadius: radius.md },
  postSuccess: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    zIndex: 12,
    alignItems: 'center',
  },
  postSuccessInner: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    maxWidth: 340,
  },
  postSuccessText: { textAlign: 'center', fontWeight: '600' },
  postCard: { position: 'absolute', left: spacing.md, right: spacing.md, zIndex: 12 },
  postCardInner: { padding: spacing.md, borderRadius: radius.md, gap: spacing.sm },
  postCardCopy: { gap: 2 },
  postCardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.lg },
  liveNotice: { position: 'absolute', left: spacing.md, right: 72, zIndex: 11 },
  liveNoticeInner: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md },
  zoomControls: {
    position: 'absolute',
    right: spacing.md,
    zIndex: 10,
  },
  sheetLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 20,
  },
});
