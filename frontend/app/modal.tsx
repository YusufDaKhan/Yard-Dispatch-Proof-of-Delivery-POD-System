import { useState, useMemo } from "react";
import { useRouter } from "expo-router";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getVehicles } from "@/src/api/vehicles";
import { createTicket, createTicketItem } from "@/src/api/tickets";
import { ApiError } from "@/src/api/client";

type DraftLineItem = {
  localId: string;
  itemName: string;
  quantity: string;
  weightKg: string;
};

export default function CreateTicketModal() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [customerInfo, setCustomerInfo] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(
    null,
  );
  const [items, setItems] = useState<DraftLineItem[]>([
    { localId: "1", itemName: "", quantity: "1", weightKg: "" },
  ]);
  const [formError, setFormError] = useState<string | null>(null);

  const addLineItem = () => {
    setItems((prev) => [
      ...prev,
      {
        localId: Date.now().toString(),
        itemName: "",
        quantity: "1",
        weightKg: "",
      },
    ]);
  };

  const removeLineItem = (localId: string) => {
    setItems((prev) =>
      prev.length > 1 ? prev.filter((item) => item.localId !== localId) : prev,
    );
  };

  const updateLineItem = (
    localId: string,
    field: keyof Omit<DraftLineItem, "localId">,
    value: string,
  ) => {
    setItems((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, [field]: value } : item,
      ),
    );
  };

  const vehiclesQuery = useQuery({
    queryKey: ["vehicles"],
    queryFn: getVehicles,
  });

  const totalWeightKg = useMemo(() => {
    return items.reduce((sum, item) => {
      const qty = parseInt(item.quantity, 10) || 0;
      const weight = parseFloat(item.weightKg) || 0;
      return sum + qty * weight;
    }, 0);
  }, [items]);

  const selectedVehicle = useMemo(() => {
    if (selectedVehicleId == null) return null;
    return vehiclesQuery.data?.find((v) => v.id == selectedVehicleId) ?? null;
  }, [vehiclesQuery.data, selectedVehicleId]);

  const isOverweight =
    selectedVehicle !== null &&
    totalWeightKg > selectedVehicle.maxLoadCapacityKg;

  const createMutation = useMutation({
    mutationFn: async (validItems: DraftLineItem[]) => {
      const createdTicket = await createTicket({
        customerInfo: customerInfo.trim(),
        deliveryAddress: deliveryAddress.trim(),
        vehicleId: selectedVehicleId,
        status: selectedVehicleId ? "Assigned" : "Created",
      });

      for (const item of validItems) {
        await createTicketItem({
          itemName: item.itemName.trim(),
          quantity: parseInt(item.quantity, 10),
          weightKg: parseFloat(item.weightKg),
          deliveryTicketId: createdTicket.id,
        });
      }

      return createdTicket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      router.back();
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setFormError(err.problem?.detail || err.message);
      } else {
        setFormError(
          "Failed to create ticket. Check your connection and try again.",
        );
      }
    },
  });

  const handleSubmit = () => {
    setFormError(null);

    if (!customerInfo.trim()) {
      setFormError("Customer info is required.");
      return;
    }
    if (!deliveryAddress.trim()) {
      setFormError("Delivery address is required.");
      return;
    }

    const hasInvalidItem = items.some((item) => {
      const qty = parseInt(item.quantity, 10) || 0;
      const weight = parseFloat(item.weightKg) || 0;
      return !item.itemName.trim() || qty <= 0 || weight <= 0;
    });

    if (hasInvalidItem) {
      setFormError(
        "Each line item needs a name, quantity above 0, and weight above 0 kg.",
      );
      return;
    }

    if (isOverweight && selectedVehicle) {
      setFormError(
        `Total weight (${totalWeightKg} kg) exceeds ${selectedVehicle.licensePlate}'s max capacity (${selectedVehicle.maxLoadCapacityKg} kg).`,
      );
      return;
    }

    createMutation.mutate(items);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={styles.title}>New Delivery Ticket</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>

      {/* Section 1: Customer & Address */}
      <Text style={styles.label}>Customer Info</Text>
      <TextInput
        value={customerInfo}
        onChangeText={setCustomerInfo}
        placeholder="e.g. BuildMart Hardware"
        placeholderTextColor="#94A3B8"
        style={styles.input}
      />

      <Text style={styles.label}>Delivery Address</Text>
      <TextInput
        value={deliveryAddress}
        onChangeText={setDeliveryAddress}
        placeholder="e.g. 42 Industrial Rd, Johannesburg"
        placeholderTextColor="#94A3B8"
        style={styles.input}
      />

      {/* Section 2: Vehicle Assignment */}
      <Text style={styles.label}>Assign Vehicle (Optional)</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipRow}
        contentContainerStyle={styles.chipRowContent}
      >
        <Pressable
          onPress={() => setSelectedVehicleId(null)}
          style={[styles.chip, selectedVehicleId === null && styles.chipActive]}
        >
          <Text
            style={[
              styles.chipText,
              selectedVehicleId === null && styles.chipTextActive,
            ]}
          >
            Unassigned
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
                {vehicle.licensePlate} ({vehicle.maxLoadCapacityKg} kg)
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Section 3: Dynamic Line Items */}
      <View style={styles.sectionHeader}>
        <Text style={styles.label}>Line Items</Text>
        <Pressable style={styles.addItemButton} onPress={addLineItem}>
          <Text style={styles.addItemText}>+ Add Item</Text>
        </Pressable>
      </View>

      {items.map((item, index) => (
        <View key={item.localId} style={styles.itemCard}>
          <View style={styles.itemCardTop}>
            <Text style={styles.itemIndex}>Item #{index + 1}</Text>
            {items.length > 1 && (
              <Pressable onPress={() => removeLineItem(item.localId)}>
                <Text style={styles.removeText}>✕ Remove</Text>
              </Pressable>
            )}
          </View>

          <TextInput
            value={item.itemName}
            onChangeText={(val) =>
              updateLineItem(item.localId, "itemName", val)
            }
            placeholder="Item description (e.g. Cement Bags 50kg)"
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />

          <View style={styles.rowInputs}>
            <View style={styles.halfInput}>
              <Text style={styles.subLabel}>Qty</Text>
              <TextInput
                value={item.quantity}
                onChangeText={(val) =>
                  updateLineItem(item.localId, "quantity", val)
                }
                keyboardType="number-pad"
                placeholder="1"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
            </View>

            <View style={styles.halfInput}>
              <Text style={styles.subLabel}>Unit Weight (kg)</Text>
              <TextInput
                value={item.weightKg}
                onChangeText={(val) =>
                  updateLineItem(item.localId, "weightKg", val)
                }
                keyboardType="decimal-pad"
                placeholder="0.0"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
            </View>
          </View>
        </View>
      ))}

      {/* Section 4: Live Load Summary, Errors & Submit */}
      <View
        style={[styles.summaryBox, isOverweight && styles.summaryBoxOverweight]}
      >
        <Text
          style={[
            styles.summaryText,
            isOverweight && styles.summaryTextOverweight,
          ]}
        >
          Total Ticket Load: {totalWeightKg} kg
          {selectedVehicle
            ? ` / ${selectedVehicle.maxLoadCapacityKg} kg max`
            : " (Unassigned)"}
        </Text>
      </View>

      {formError && <Text style={styles.errorBanner}>{formError}</Text>}

      <Pressable
        style={[
          styles.submitButton,
          (createMutation.isPending || isOverweight) &&
            styles.submitButtonDisabled,
        ]}
        disabled={createMutation.isPending}
        onPress={handleSubmit}
      >
        {createMutation.isPending ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.submitButtonText}>Create Ticket</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0F172A",
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#64748B",
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 6,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 4,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: "#0F172A",
    marginBottom: 12,
  },
  chipRow: {
    flexGrow: 0,
    marginBottom: 16,
  },
  chipRowContent: {
    paddingRight: 16,
  },
  chip: {
    backgroundColor: "#E2E8F0",
    paddingHorizontal: 12,
    paddingVertical: 8,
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
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  addItemButton: {
    backgroundColor: "#E2E8F0",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addItemText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
  },
  itemCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  itemCardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  itemIndex: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
  },
  removeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#DC2626",
  },
  rowInputs: {
    flexDirection: "row",
    gap: 10,
  },
  halfInput: {
    flex: 1,
  },
  summaryBox: {
    backgroundColor: "#E2E8F0",
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  summaryBoxOverweight: {
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
  },
  summaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "center",
  },
  summaryTextOverweight: {
    color: "#991B1B",
  },
  errorBanner: {
    backgroundColor: "#FEE2E2",
    color: "#991B1B",
    padding: 12,
    borderRadius: 10,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 12,
  },
  submitButton: {
    backgroundColor: "#0F172A",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
