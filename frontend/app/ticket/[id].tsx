import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Pressable,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  useQuery,
  useQueryClient,
  useMutation,
  QueryClient,
} from "@tanstack/react-query";
import { getTicketById, getTicketItems, updateTicket } from "@/src/api/tickets";
import { DeliveryTicketDTO, TicketStatus } from "@/src/types/dispatch";

type StatusTransitionConfig = {
  canStartTransit: boolean;
  canReturn: boolean;
  canCapturePod: boolean;
  isTerminal: boolean;
  bannerText: string;
};

const STATUS_NEXT_STEPS: Record<TicketStatus, StatusTransitionConfig> = {
  Created: {
    canStartTransit: true,
    canReturn: false,
    canCapturePod: false,
    isTerminal: false,
    bannerText: "Ticket is created. Assign or start transit delivery.",
  },
  Assigned: {
    canStartTransit: true,
    canReturn: false,
    canCapturePod: false,
    isTerminal: false,
    bannerText: "Ready for depature. Tap start Transit when leaving the yard.",
  },
  InTransit: {
    canStartTransit: false,
    canReturn: true,
    canCapturePod: true,
    isTerminal: false,
    bannerText:
      "In transit. Complete Proof of Delivery below or mark as Returned",
  },
  Delivered: {
    canStartTransit: false,
    canReturn: false,
    canCapturePod: false,
    isTerminal: true,
    bannerText: "Delivery complete and Proof of Delivery recorded",
  },
  Returned: {
    canStartTransit: false,
    canReturn: false,
    canCapturePod: false,
    isTerminal: true,
    bannerText: "Ticket marked as Returned to yard.",
  },
  Rescheduled: {
    canStartTransit: true,
    canReturn: false,
    canCapturePod: false,
    isTerminal: false,
    bannerText:
      "Remain marked In transit once delivery is made and Proof of Delivery is recorded mark as delivered ",
  },
  Cancelled: {
    canStartTransit: false,
    canReturn: false,
    canCapturePod: false,
    isTerminal: true,
    bannerText: "Ticket has been cancelled.",
  },
};

export default function TicketDetailScreen() {
  const queryClient = useQueryClient();
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const { id } = useLocalSearchParams<{ id: string }>();
  const rawId = Array.isArray(id) ? id[0] : id;
  const ticketIdNum = Number(rawId);
  const isValidId =
    Boolean(rawId) && Number.isFinite(ticketIdNum) && ticketIdNum > 0;

  const ticketQuery = useQuery({
    queryKey: ["ticket", rawId],
    queryFn: () => getTicketById(rawId!),
    enabled: isValidId,

    initialData: () => {
      const cachedLists = queryClient.getQueriesData<DeliveryTicketDTO[]>({
        queryKey: ["tickets"],
      });
      for (const [, list] of cachedLists) {
        const match = list?.find((t) => t.id === ticketIdNum);
        if (match) return match;
      }
      return undefined;
    },
  });

  const itemsQuery = useQuery({
    queryKey: ["ticketItems", rawId],
    queryFn: () => getTicketItems(rawId!),
    enabled: isValidId,
  });

  const statusMutation = useMutation({
    mutationFn: (nextStatus: TicketStatus) =>
      updateTicket({
        ...ticketQuery.data!,
        status: nextStatus,
      }),
    onSuccess: async (_updatedTicket, nextStatus) => {
      setFeedbackBanner(`Status updated to ${nextStatus}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["ticket", rawId] }),
        queryClient.invalidateQueries({ queryKey: ["tickets"] }),
        queryClient.invalidateQueries({ queryKey: ["vehicleManifest"] }),
      ]);
    },
  });

  if (!isValidId) {
    return (
      <View style={styles.centerState}>
        <Text style={styles.errorText}>Invalid ticket ID.</Text>
      </View>
    );
  }

  if (ticketQuery.isLoading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color="#0f172A" />
      </View>
    );
  }

  if (ticketQuery.isError || !ticketQuery.data) {
    return (
      <View style={styles.centerState}>
        <Text style={styles.errorText}>Could not load ticket details</Text>
      </View>
    );
  }

  const ticket = ticketQuery.data;
  const transition = STATUS_NEXT_STEPS[ticket.status];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        {/* Status Progression Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Status & Actions</Text>
          <Text style={styles.bannerText}>{transition.bannerText}</Text>

          {feedbackBanner && (
            <View style={styles.feedbackBanner}>
              <Text style={styles.feedbackText}>{feedbackBanner}</Text>
            </View>
          )}

          {statusMutation.isError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>
                {statusMutation.error instanceof Error
                  ? statusMutation.error.message
                  : "Failed to update ticket status."}
              </Text>
            </View>
          )}

          <View style={styles.buttonRow}>
            {transition.canStartTransit && (
              <Pressable
                style={[
                  styles.primaryButton,
                  statusMutation.isPending && styles.buttonDisabled,
                ]}
                disabled={statusMutation.isPending}
                onPress={() => statusMutation.mutate("InTransit")}
              >
                <Text style={styles.primaryButtonText}>
                  {statusMutation.isPending ? "Updating..." : "Start Transit"}
                </Text>
              </Pressable>
            )}

            {transition.canReturn && (
              <Pressable
                style={[
                  styles.dangerButton,
                  statusMutation.isPending && styles.buttonDisabled,
                ]}
                disabled={statusMutation.isPending}
                onPress={() => statusMutation.mutate("Returned")}
              >
                <Text style={styles.dangerButtonText}>
                  {statusMutation.isPending ? "Updating..." : "Mark Returned"}
                </Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Load Items Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Load Items</Text>
          {itemsQuery.isLoading ? (
            <ActivityIndicator size="small" color="#0F172A" />
          ) : (itemsQuery.data ?? []).length === 0 ? (
            <Text style={styles.emptyText}>
              No items listed for this ticket.
            </Text>
          ) : (
            (itemsQuery.data ?? []).map((item) => (
              <View key={item.id} style={styles.itemRow}>
                <Text style={styles.itemName}>{item.description}</Text>
                <Text style={styles.itemMeta}>
                  Qty: {item.quantity} · {item.weightKg} kg
                </Text>
              </View>
            ))
          )}
        </View>
        <Text style={styles.orderNumber}>{ticket.dispatchOrderNumber}</Text>
        <Text style={styles.status}>{ticket.status}</Text>
        <Text style={styles.customer}>{ticket.customerInfo}</Text>
        <Text style={styles.address}>{ticket.deliveryAddress}</Text>
      </View>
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
  centerState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    padding: 24,
  },
  errorText: {
    color: "#991B1B",
    fontSize: 13,
    fontWeight: "600",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 16,
  },
  orderNumber: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 6,
  },
  status: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E40AF",
    marginBottom: 10,
  },
  customer: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1E293B",
    marginBottom: 4,
  },
  address: {
    fontSize: 14,
    color: "#64748B",
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 8,
  },
  bannerText: {
    fontSize: 14,
    color: "#475569",
    marginBottom: 12,
    lineHeight: 20,
  },
  feedbackBanner: {
    backgroundColor: "#DCFCE7",
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  feedbackText: {
    color: "#166534",
    fontSize: 13,
    fontWeight: "600",
  },
  errorBanner: {
    backgroundColor: "#FEE2E2",
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 10,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: "#0F172A",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  dangerButton: {
    flex: 1,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  dangerButtonText: {
    color: "#991B1B",
    fontSize: 14,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  emptyText: {
    fontSize: 14,
    color: "#64748B",
    fontStyle: "italic",
  },
  itemRow: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  itemName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
  },
  itemMeta: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
  },
});
