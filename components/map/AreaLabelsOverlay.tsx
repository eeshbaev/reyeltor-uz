import { useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { allAreaPoints } from '@/lib/cities/areas';
import { fixedColors } from '@/lib/design/colors';

const MIN_ZOOM = 14;
const MAX_LABELS = 40;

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
    labels.push({ name: feature.properties.name, x: pos.x, y: pos.y });
    if (labels.length >= MAX_LABELS) break;
  }

  return (
    <View style={styles.overlay} pointerEvents="none">
      {labels.map((label) => (
        <View key={`${label.name}-${Math.round(label.x)}`} style={[styles.wrap, { left: label.x - 60, top: label.y - 8 }]}>
          <AppText variant="micro" style={styles.text} numberOfLines={1}>
            {label.name}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 9 },
  wrap: { position: 'absolute', width: 120, alignItems: 'center' },
  text: {
    color: fixedColors.slate900,
    fontWeight: '600',
    textAlign: 'center',
    textShadowColor: 'rgba(255,255,255,0.95)',
    textShadowRadius: 3,
  },
});
