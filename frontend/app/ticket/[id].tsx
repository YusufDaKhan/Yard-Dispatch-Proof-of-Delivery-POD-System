import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Pressable,
  TextInput,
  Image,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { getTicketById, getTicketItems, updateTicket } from "@/src/api/tickets";
import { DeliveryTicketDTO, TicketStatus } from "@/src/types/dispatch";
import { createPodRecord } from "@/src/api/pod";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";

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
    bannerText: "Ready for departure. Tap start Transit when leaving the yard.",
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

  // pod state hooks
  const [recipientName, setRecipientName] = useState("");
  const [podNotes, setPodNotes] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [coords, setCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [podError, setPodError] = useState<string | null>(null);

  const handleTakePhoto = async () => {
    setPodError(null);
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setPodError("Access is required in order to Upload Proof Of Delivery");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({ quality: 0.6 });

    if (!result.canceled && result.assets.length > 0) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const handleCaptureLocation = async () => {
    setPodError(null);
    const foreGroundpermission =
      await Location.requestForegroundPermissionsAsync();
    if (!foreGroundpermission.granted) {
      setPodError("Location required for GPS pin on successful Delivery");
      return;
    }

    const location = await Location.getCurrentPositionAsync({});
    setCoords({
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    });
  };

  const podMutation = useMutation({
    mutationFn: async () => {
      if (!recipientName.trim() || !photoUri?.trim()) {
        throw new Error("Recipient name and photo evidence required");
      }

      const gpsLine = coords
        ? `GPS: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`
        : "";
      const combinedNotes = [podNotes.trim(), gpsLine]
        .filter(Boolean)
        .join("\n");

      return await createPodRecord({
        deliveryTicketId: Number(rawId),
        receivedBy: recipientName.trim(),
        receivedDate: new Date().toISOString(),
        proofOfDelivery: photoUri.trim(),
        notes: combinedNotes,
        receivedSignature: undefined,
      });
    },
    onSuccess: async () => {
      setPodError(null);
      setFeedbackBanner("Proof of Delivery Recorded");
      setRecipientName("");
      setPodNotes("");
      setPhotoUri(null);
      setCoords(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["ticket", rawId] }),
        queryClient.invalidateQueries({ queryKey: ["tickets"] }),
        queryClient.invalidateQueries({ queryKey: ["vehicleManifest"] }),
      ]);
    },
    onError: (err) => {
      setPodError(
        err instanceof Error
          ? err.message
          : "Failed to submit Proof of Delivery",
      );
    },
  });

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
      {/* Ticket Header Card */}
      <View style={styles.card}>
        <Text style={styles.orderNumber}>{ticket.dispatchOrderNumber}</Text>
        <Text style={styles.status}>{ticket.status}</Text>
        <Text style={styles.customer}>{ticket.customerInfo}</Text>
        <Text style={styles.address}>{ticket.deliveryAddress}</Text>
      </View>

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
          <Text style={styles.emptyText}>No items listed for this ticket.</Text>
        ) : (
          (itemsQuery.data ?? []).map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <Text style={styles.itemName}>{item.itemName}</Text>
              <Text style={styles.itemMeta}>
                Qty: {item.quantity} · {item.weightKg} kg
              </Text>
            </View>
          ))
        )}
      </View>

      {/* Proof of Delivery Card */}
      {transition.canCapturePod && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Proof of Delivery</Text>
          {podError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{podError}</Text>
            </View>
          )}

          <TextInput
            style={styles.input}
            placeholder="Recipient name"
            value={recipientName}
            onChangeText={setRecipientName}
          />
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Delivery notes (optional)"
            value={podNotes}
            onChangeText={setPodNotes}
            multiline
          />

          <View style={styles.buttonRow}>
            <Pressable
              style={[
                styles.primaryButton,
                podMutation.isPending && styles.buttonDisabled,
              ]}
              disabled={podMutation.isPending}
              onPress={handleTakePhoto}
            >
              <Text style={styles.primaryButtonText}>Take Photo</Text>
            </Pressable>

            <Pressable
              style={[
                styles.primaryButton,
                podMutation.isPending && styles.buttonDisabled,
              ]}
              disabled={podMutation.isPending}
              onPress={handleCaptureLocation}
            >
              <Text style={styles.primaryButtonText}>Capture Location</Text>
            </Pressable>
          </View>

          {photoUri && (
            <Image source={{ uri: photoUri }} style={styles.photoPreview} />
          )}

          {coords && (
            <Text style={[styles.itemMeta, { marginTop: 8 }]}>
              GPS: {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
            </Text>
          )}

          <Pressable
            style={[
              styles.primaryButton,
              { marginTop: 12 },
              podMutation.isPending && styles.buttonDisabled,
            ]}
            disabled={podMutation.isPending}
            onPress={() => podMutation.mutate()}
          >
            <Text style={styles.primaryButtonText}>
              {podMutation.isPending ? "Submitting..." : "Submit POD"}
            </Text>
          </Pressable>
        </View>
      )}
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
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0F172A",
    backgroundColor: "#FFFFFF",
    marginBottom: 12,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  photoPreview: {
    width: "100%",
    height: 180,
    borderRadius: 8,
    marginTop: 12,
  },
});
