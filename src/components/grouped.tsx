import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, usePalette } from '@/constants/theme';

/** Inset-grouped section, matching UITableView.Style.insetGrouped / Material cards. */
export function Section({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: string;
  children: ReactNode;
}) {
  const palette = usePalette();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.section}>
      {title ? (
        <Text style={[styles.header, { color: palette.secondaryLabel }]}>{title}</Text>
      ) : null}
      <View style={[styles.card, { backgroundColor: palette.cell }]}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {i > 0 ? (
              <View style={[styles.separator, { backgroundColor: palette.separator }]} />
            ) : null}
            {child}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Text style={[styles.footer, { color: palette.secondaryLabel }]}>{footer}</Text>
      ) : null}
    </View>
  );
}

export function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  const palette = usePalette();
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color: palette.label }]}>{label}</Text>
      {typeof value === 'string' ? (
        <Text
          style={[styles.value, { color: palette.secondaryLabel }]}
          numberOfLines={2}
          selectable>
          {value}
        </Text>
      ) : (
        <View style={styles.valueView}>{value}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginHorizontal: Spacing.four, marginTop: Spacing.five },
  header: {
    fontSize: 15,
    fontWeight: '600',
    marginHorizontal: Spacing.four,
    marginBottom: Spacing.two,
  },
  card: { borderRadius: Radius, borderCurve: 'continuous', overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.four },
  footer: { fontSize: 13, marginHorizontal: Spacing.four, marginTop: Spacing.two },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.four,
    paddingHorizontal: Spacing.four,
    minHeight: 48,
    paddingVertical: Spacing.three,
  },
  label: { fontSize: 17 },
  value: { fontSize: 17, flexShrink: 1, textAlign: 'right' },
  valueView: { flexShrink: 1, alignItems: 'flex-end' },
});
