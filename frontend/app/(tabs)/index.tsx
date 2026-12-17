import { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  FlatList,
  ActivityIndicator,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { TicketStatus, DeliveryTicketDTO } from "../../src/types/dispatch";
import { getTickets } from "../../src/api/tickets";
import { getVehicles } from "../../src/api/vehicles";

const STATUS_OPTIONS: (TicketStatus | undefined)[] = [
  undefined,
  "Created",
  "Assigned",
  "InTransit",
  "Delivered",
  "Cancelled",
  "Returned",
  "Rescheduled",
];

function getStatusColors(status: TicketStatus) {
  switch (status) {
    case "Delivered":
      return { bg: "#DCFCE7", text: "#166534" };
    case "InTransit":
      return { bg: "#DBEAFE", text: "#1E40AF" };
    case "Assigned":
      return { bg: "#FEF3C7", text: "#92400E" };
    case "Rescheduled":
      return { bg: "#F3E8FF", text: "#6B21A8" };
    case "Returned":
    case "Cancelled":
      return { bg: "#FEE2E2", text: "#991B1B" };
    case "Created":
    default:
      return { bg: "#E2E8F0", text: "#334155" };
  }
}

export default function DispatchBoardScreen() {
  const router = useRouter();

  // Search & filter state
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<
    TicketStatus | undefined
  >(undefined);
  const [selectedVehicleId, setSelectedVehicleId] = useState<
    number | undefined
  >(undefined);

  // Debounce search input (350ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch filtered tickets
  const ticketsQuery = useQuery({
    queryKey: [
      "tickets",
      {
        status: selectedStatus,
        vehicleId: selectedVehicleId,
        search: debouncedSearch,
      },
    ],
    queryFn: () =>
      getTickets({
        status: selectedStatus,
        vehicleId: selectedVehicleId,
        search: debouncedSearch || undefined,
      }),
  });

  // Fetch vehicles for filter chips & card labels
  const vehiclesQuery = useQuery({
    queryKey: ["vehicles"],
    queryFn: getVehicles,
  });

  // Map vehicleId -> "PLATE (Driver)"
  const vehicleMap = useMemo(() => {
    const map = new Map<number, string>();
    vehiclesQuery.data?.forEach((v) => {
      map.set(v.id, `${v.licensePlate} (${v.driverName})`);
    });
    return map;
  }, [vehiclesQuery.data]);

  const renderTicketCard = ({ item }: { item: DeliveryTicketDTO }) => {
    const badge = getStatusColors(item.status);
    const assignedTruck = item.vehicleId
      ? (vehicleMap.get(item.vehicleId) ?? `Vehicle #${item.vehicleId}`)
      : "Unassigned";

    return (
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        onPress={() =>
          router.push({
            pathname: "/ticket/[id]",
            params: { id: String(item.id) },
          })
        }
      >
        <View style={styles.cardHeader}>
          <Text style={styles.orderNumber}>
            {item.dispatchOrderNumber || `Ticket #${item.id}`}
          </Text>
          <View style={[styles.badge, { backgroundColor: badge.bg }]}>
            <Text style={[styles.badgeText, { color: badge.text }]}>
              {item.status}
            </Text>
          </View>
        </View>

        <Text style={styles.customer}>{item.customerInfo}</Text>
        <Text style={styles.address}>{item.deliveryAddress}</Text>

        <View style={styles.cardFooter}>
          <Text style={styles.vehicle}>{assignedTruck}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={styles.title}>Yard Dispatch Board</Text>
        <Pressable
          style={styles.newButton}
          onPress={() => router.push("/modal")}
        >
          <Text style={styles.newButtonText}>+ New Ticket</Text>
        </Pressable>
      </View>

      {/* Search Box */}
      <View style={styles.searchWrapper}>
        <TextInput
          value={searchInput}
          onChangeText={setSearchInput}
          placeholder="Search order #, customer, or address..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
        />
        {searchInput.length > 0 && (
          <Pressable
            onPress={() => setSearchInput("")}
            style={styles.clearButton}
          >
            <Text style={styles.clearButtonText}>✕</Text>
          </Pressable>
        )}
      </View>

      {/* Status Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipRow}
        contentContainerStyle={styles.chipRowContent}
      >
        {STATUS_OPTIONS.map((status) => {
          const isActive = selectedStatus === status;
          return (
            <Pressable
              key={status ?? "ALL"}
              onPress={() => setSelectedStatus(status)}
              style={[styles.chip, isActive && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, isActive && styles.chipTextActive]}
              >
                {status ?? "All"}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Vehicle Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipRow}
        contentContainerStyle={styles.chipRowContent}
      >
        <Pressable
          onPress={() => setSelectedVehicleId(undefined)}
          style={[
            styles.chip,
            selectedVehicleId === undefined && styles.chipActive,
          ]}
        >
          <Text
            style={[
              styles.chipText,
              selectedVehicleId === undefined && styles.chipTextActive,
            ]}
          >
            All Trucks
          </Text>
        </Pressable>

        {vehiclesQuery.data?.map((vehicle) => {
          const isActive = selectedVehicleId === vehicle.id;
          return (
            <Pressable
              key={vehicle.id}
              onPress={() => setSelectedVehicleId(vehicle.id)}
              style={[styles.chip, isActive && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, isActive && styles.chipTextActive]}
              >
                {vehicle.licensePlate}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Ticket Feed */}
      {ticketsQuery.isLoading ? (
        <ActivityIndicator size="large" color="#0F172A" style={styles.loader} />
      ) : ticketsQuery.isError ? (
        <View style={styles.centerState}>
          <Text style={styles.errorText}>Could not load dispatch tickets.</Text>
          <Pressable
            style={styles.retryButton}
            onPress={() => ticketsQuery.refetch()}
          >
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={ticketsQuery.data ?? []}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderTicketCard}
          refreshing={ticketsQuery.isRefetching}
          onRefresh={ticketsQuery.refetch}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No tickets match your current filters.
            </Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0F172A",
  },
  newButton: {
    backgroundColor: "#0F172A",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  newButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: "#0F172A",
  },
  clearButton: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  clearButtonText: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "700",
  },
  chipRow: {
    flexGrow: 0,
    marginBottom: 10,
  },
  chipRowContent: {
    paddingRight: 16,
  },
  chip: {
    backgroundColor: "#E2E8F0",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: "#0F172A",
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  loader: {
    marginTop: 40,
  },
  listContent: {
    paddingBottom: 24,
    gap: 10,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardPressed: {
    opacity: 0.85,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  orderNumber: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  customer: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1E293B",
    marginBottom: 2,
  },
  address: {
    fontSize: 13,
    color: "#64748B",
    marginBottom: 8,
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 8,
  },
  vehicle: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  centerState: {
    alignItems: "center",
    marginTop: 32,
    gap: 12,
  },
  errorText: {
    fontSize: 14,
    color: "#DC2626",
  },
  retryButton: {
    backgroundColor: "#0F172A",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  emptyText: {
    textAlign: "center",
    color: "#64748B",
    marginTop: 32,
    fontSize: 14,
  },
});
