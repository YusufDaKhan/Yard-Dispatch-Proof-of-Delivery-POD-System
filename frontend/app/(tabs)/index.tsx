// All imports
import {useState, useEffect, useMemo} from 'react';
import {View, Text, StyleSheet, TextInput, Pressable, ScrollView, FlatList, ActivityIndicator} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import {TicketStatus, DeliveryTicketDTO} from '../../src/types/dispatch';
import {getTickets} from '../../src/api/tickets'
import {getVehicles} from '../../src/api/vehicles'


const STATUS_OPTIONS: (TicketStatus | undefined)[] = [
  undefined,
  'Pending',
  'Assigned',
  'InTransit',
  'Delivered',
  'Returned',
  'Cancelled',
];

function getStatusColors(status: TicketStatus) {
  switch (status) {
    case 'Delivered':
      return { bg: '#DCFCE7', text: '#166534' };
    case 'InTransit':
      return { bg: '#DBEAFE', text: '#1E40AF' };
    case 'Assigned':
      return { bg: '#FEF3C7', text: '#92400E' };
    case 'Returned':
    case 'Cancelled':
      return { bg: '#FEE2E2', text: '#991B1B' };
    default:
      return { bg: '#E2E8F0', text: '#334155' };
  }
}


export default function DispatchBoardScreen() {

  // 1. Search states
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // 2. Filter states
  const [selectedStatus, setSelectedStatus] = useState<TicketStatus | undefined>(undefined);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | undefined>(undefined);

  // 3. Debounce effect (350ms delay)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput]);

  //4. Tickets Query 
  const ticketsQuery = useQuery({
    queryKey: ['tickets', {status: selectedStatus, vehicleId: selectedVehicleId, search: debouncedSearch }],
    queryFn: () =>
      getTickets({
        status: selectedStatus,
        vehicleId: selectedVehicleId,
        search: debouncedSearch || undefined,
      }),
  });

  //5. Vehicles Query
 const vehiclesQuery = useQuery({
  queryKey: ['vehicles'],
  queryFn: getVehicles,
 })

  //6. Vehicle lookup
 const vehicleMap = useMemo(() => {
  const map = new Map<number, string>();
  vehiclesQuery.data?.forEach((v) => {
    map.set(v.id, `${v.licensePlate} (${v.driverName})`);
  });
  return map
 }, [vehiclesQuery.data]);
 
 return (
    <View style={styles.container}>
      <Text>Yard Dispatch Board</Text>
    </View>
  );

}

const styles = StyleSheet.create({
  container: {flex:1, backgroundColor: '#F8FAFC', padding: 16}
})

