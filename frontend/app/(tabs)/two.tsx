import { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { getVehicles, getVehicleManifest } from '@/src/api/vehicles';
import { useRouter } from 'expo-router';

export default function VehicleManifestScreen() {
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);
  const router = useRouter();

  const vehiclesQuery = useQuery({
    queryKey: ['vehicles'],
    queryFn: getVehicles,
  });

  const activeVehicleId = selectedVehicleId ?? vehiclesQuery.data?.[0]?.id ?? null;

  const manifestQuery = useQuery({
    queryKey: ['vehicleManifest', activeVehicleId],
    queryFn: () => getVehicleManifest(activeVehicleId!),
    enabled: activeVehicleId !== null,
  });

  const loadStats = useMemo(() => {
    const manifest = manifestQuery.data;
    if (!manifest || manifest.maxLoadCapacityKg <= 0) {
      return { percent: 0, barColor: '#16A34A' };
    }

    const rawPercent = (manifest.activeAssignedWeightKg / manifest.maxLoadCapacityKg) * 100;
    const percent = Math.min(Math.max(rawPercent, 0), 100);

    let barColor = '#16A34A'; // Green (< 75%)
    if (percent > 90) {
      barColor = '#DC2626'; // Red (> 90%)
    } else if (percent >= 75) {
      barColor = '#D97706'; // Amber (75% - 90%)
    }

    return { percent, barColor };
  }, [manifestQuery.data]);

  const manifest = manifestQuery.data;
  const activeTickets = manifest?.activeTickets ?? [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={manifestQuery.isRefetching}
          onRefresh={() => {
            vehiclesQuery.refetch();
            manifestQuery.refetch();
          }}
        />
      }
    >
      {/* Header */}
      <Text style={styles.title}>Vehicle Load & Manifest</Text>
      <Text style={styles.subtitle}>Select a vehicle to inspect load capacity and active stops</Text>

      {/* Section 1: Vehicle Selector Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipRow}
        contentContainerStyle={styles.chipRowContent}
      >
        {vehiclesQuery.data?.map((vehicle) => {
          const isActive = vehicle.id === activeVehicleId;
          return (
            <Pressable
              key={vehicle.id}
              onPress={() => setSelectedVehicleId(vehicle.id)}
              style={[styles.chip, isActive && styles.chipActive]}
            >
              <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                {vehicle.licensePlate} • {vehicle.driverName}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Loading & Error States */}
      {(vehiclesQuery.isLoading || manifestQuery.isLoading) && (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#0F172A" />
          <Text style={styles.mutedText}>Loading vehicle manifest...</Text>
        </View>
      )}

      {manifestQuery.isError && (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>
            Could not load manifest for this vehicle. Pull down to retry.
          </Text>
        </View>
      )}

      {/* Section 2: Capacity Summary Card */}
      {manifest && !manifestQuery.isLoading && (
        <>
          <View style={styles.capacityCard}>
            <View style={styles.capacityHeader}>
              <View>
                <Text style={styles.plateText}>{manifest.licensePlate}</Text>
                <Text style={styles.driverText}>Driver: {manifest.driverName}</Text>
              </View>
              <View style={[styles.percentBadge, { backgroundColor: loadStats.barColor }]}>
                <Text style={styles.percentBadgeText}>{Math.round(loadStats.percent)}% Full</Text>
              </View>
            </View>

            {/* Progress Bar */}
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${loadStats.percent}%`,
                    backgroundColor: loadStats.barColor,
                  },
                ]}
              />
            </View>

            {/* Weight Breakdown Metrics */}
            <View style={styles.metricsRow}>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Assigned</Text>
                <Text style={styles.metricValue}>{manifest.activeAssignedWeightKg} kg</Text>
              </View>

              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Max Capacity</Text>
                <Text style={styles.metricValue}>{manifest.maxLoadCapacityKg} kg</Text>
              </View>

              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Remaining</Text>
                <Text
                  style={[
                    styles.metricValue,
                    manifest.remainingCapacityKg < 0 && styles.overweightValue,
                  ]}
                >
                  {manifest.remainingCapacityKg} kg
                </Text>
              </View>
            </View>
          </View>

          {/* Section 3: Active Assigned Tickets */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Active Assigned Tickets</Text>
            <Text style={styles.countBadge}>{activeTickets.length}</Text>
          </View>

          {activeTickets.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No active deliveries</Text>
              <Text style={styles.mutedText}>
                This vehicle currently has no tickets assigned or in transit.
              </Text>
            </View>
          ) : (
            activeTickets.map((ticket) => (
              <Pressable 
              key={ticket.id} 
              style={({ pressed }) => [styles.ticketCard, pressed && { opacity: 0.85 }]}
              onPress={() =>
                router.push({
                  pathname: '/ticket/[id]',
                  params: { id: String(ticket.id) },
                })
              }
            >
                <View style={styles.ticketTopRow}>
                  <Text style={styles.orderNumber}>{ticket.dispatchOrderNumber}</Text>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillText}>{ticket.status}</Text>
                  </View>
                </View>

                <Text style={styles.customerText}>{ticket.customerInfo}</Text>
                <Text style={styles.addressText}>{ticket.deliveryAddress}</Text>
              </Pressable>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 14,
  },
  chipRow: {
    flexGrow: 0,
    marginBottom: 16,
  },
  chipRowContent: {
    paddingRight: 16,
  },
  chip: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: '#0F172A',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 10,
  },
  mutedText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
  errorCard: {
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  errorText: {
    color: '#991B1B',
    fontSize: 13,
    fontWeight: '600',
  },
  capacityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 20,
  },
  capacityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  plateText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  driverText: {
    fontSize: 13,
    color: '#475569',
    marginTop: 2,
  },
  percentBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  percentBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  progressTrack: {
    height: 12,
    backgroundColor: '#E2E8F0',
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 14,
  },
  progressFill: {
    height: '100%',
    borderRadius: 6,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
  },
  metricItem: {
    alignItems: 'center',
    flex: 1,
  },
  metricLabel: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  overweightValue: {
    color: '#DC2626',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  countBadge: {
    backgroundColor: '#E2E8F0',
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: 'hidden',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#334155',
  },
  ticketCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  ticketTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  orderNumber: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusPill: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E40AF',
  },
  customerText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 2,
  },
  addressText: {
    fontSize: 13,
    color: '#64748B',
  },
});