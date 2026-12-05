import { useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { allAreaPoints } from '@/lib/cities/areas';
import { fixedColors } from '@/lib/design/colors';

const MIN_ZOOM = 12.5;
const MAX_LABELS = 45;
/** Room a label needs on screen; closer labels are skipped so names never pile up. */
const BOX_W = 110;
const BOX_H = 22;

interface AreaLabelsOverlayProps {
  zoom: number;
  project: (lng: number, lat: number) => { x: number; y: number } | null;
}

/** Mahalla / neighbourhood names of the regional cities, shown from street level (native map). */
export function AreaLabelsOverlay({ zoom, project }: AreaLabelsOverlayProps) {
  const { width, height } = useWindowDimensions();
  const points = useMemo(() => allAreaPoints().features, []);

  if (zoom < MIN_ZOOM) return null;

  const labels: { name: string; x: number; y: number }[] = [];
  for (const feature of points) {
    const [lng, lat] = feature.geometry.coordinates;
    const pos = project(lng, lat);
    if (!pos || pos.x < -40 || pos.y < -20 || pos.x > width + 40 || pos.y > height + 20) continue;
    if (labels.some((l) => Math.abs(l.x - pos.x) < BOX_W && Math.abs(l.y - pos.y) < BOX_H)) continue;
    labels.push({ name: feature.properties.name, x: pos.x, y: pos.y });
    if (labels.length >= MAX_LABELS) break;
  }

  return (
    <View style={styles.overlay} pointerEvents="none">
      {labels.map((label) => (
        <View key={`${label.name}-${Math.round(label.x)}`} style={[styles.wrap, { left: label.x - 60, top: label.y - 18 }]}>
          <AppText variant="micro" style={styles.text} numberOfLines={1}>
            {label.name}
          </AppText>
          <View style={styles.dot} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 9 },
  wrap: { position: 'absolute', width: 120, alignItems: 'center' },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 1,
    backgroundColor: fixedColors.blue,
    borderWidth: 1,
    borderColor: fixedColors.white ?? 'white',
  },
  text: {
    color: fixedColors.blueDark,
    fontWeight: '600',
    textAlign: 'center',
    textShadowColor: 'rgba(255,255,255,0.95)',
    textShadowRadius: 3,
  },
});
