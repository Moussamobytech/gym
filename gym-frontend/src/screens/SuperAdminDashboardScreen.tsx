import React, { useState, useCallback, useContext } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, TextInput, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { API_URL } from '../config';
import { AuthContext } from '../context/AuthContext';
import { SuperAdminTabScreenProps } from '../types/navigation';
import { User } from '../types/data';
import { useAlert } from '../components/CustomAlert';

type Props = SuperAdminTabScreenProps<'Dashboard'>;

export default function SuperAdminDashboardScreen({ navigation }: Props) {
  const { authState, logout } = useContext(AuthContext);
  const { showAlert, AlertComponent } = useAlert();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'ALL' | 'MANAGER' | 'CLIENT'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API_URL}/admin/users`, {
        headers: { Authorization: `Bearer ${authState.jwt}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUsers(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error(error);
      showAlert({
        type: 'error',
        title: 'Erreur',
        message: 'Impossible de charger les utilisateurs.',
      });
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchUsers();
    }, [])
  );

  const handleDeleteUser = (userId: number, name: string) => {
    showAlert({
      type: 'warning',
      title: 'Suppression',
      message: `Supprimer ${name || 'cet utilisateur'} ? Si c'est un gérant, tous ses membres associés seront également supprimés.`,
      buttons: [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await fetch(`${API_URL}/admin/users/${userId}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${authState.jwt}` },
              });
              if (res.ok) {
                showAlert({
                  type: 'success',
                  title: 'Succès',
                  message: 'Utilisateur supprimé.',
                });
                fetchUsers();
              } else {
                const text = await res.text();
                let msg = text;
                try {
                  msg = JSON.parse(text)?.message || text;
                } catch {}
                showAlert({
                  type: 'error',
                  title: 'Erreur',
                  message: msg || "Impossible de supprimer l'utilisateur.",
                });
              }
            } catch {
              showAlert({
                type: 'error',
                title: 'Erreur',
                message: 'Problème réseau.',
              });
            }
          },
        },
      ],
    });
  };

  const handleLogout = () => {
    showAlert({
      type: 'warning',
      title: 'Déconnexion',
      message: 'Voulez-vous quitter l’espace Super Admin ?',
      buttons: [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Déconnexion', style: 'destructive', onPress: () => { void logout(); } },
      ],
    });
  };

  const filteredUsers = users.filter((u) => {
    const matchesRole = filter === 'ALL' || u.role === filter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (u.firstName && u.firstName.toLowerCase().includes(q)) ||
      (u.lastName && u.lastName.toLowerCase().includes(q)) ||
      (u.phoneNumber && u.phoneNumber.toLowerCase().includes(q));
    return matchesRole && matchesSearch;
  });

  const managerCount = users.filter((u) => u.role === 'MANAGER').length;
  const clientCount = users.filter((u) => u.role === 'CLIENT').length;

  const renderItem = ({ item }: { item: User }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{item.firstName} {item.lastName}</Text>
          <Text style={styles.userPhone}>{item.phoneNumber}</Text>
        </View>
        <View style={[styles.roleBadge, item.role === 'MANAGER' ? styles.badgeManager : styles.badgeClient]}>
          <Text style={[item.role === 'MANAGER' ? styles.textManager : styles.textClient]}>
            {item.role === 'SUPER_ADMIN' ? 'ADMIN' : item.role === 'MANAGER' ? 'GÉRANT' : 'CLIENT'}
          </Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.dateText}>
          Inscrit le {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Non renseigné'}
        </Text>
        {item.role !== 'SUPER_ADMIN' && (
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => handleDeleteUser(item.id, `${item.firstName || ''} ${item.lastName || ''}`.trim())}
          >
            <Feather name="trash-2" size={18} color={colors.error} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {AlertComponent}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerLabel}>ADMINISTRATION</Text>
          <Text style={styles.title}>Super Admin</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <Ionicons name="log-out-outline" size={24} color={colors.error} />
        </TouchableOpacity>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={18} color={colors.textSecondary} style={{ marginRight: 8 }} />
        <TextInput
          placeholder="Rechercher par nom ou téléphone..."
          placeholderTextColor={colors.textSecondary}
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <View style={styles.filterContainer}>
        {(['ALL', 'MANAGER', 'CLIENT'] as const).map((f) => {
          const label =
            f === 'ALL'
              ? `Tous (${users.length})`
              : f === 'MANAGER'
                ? `Gérants (${managerCount})`
                : `Clients (${clientCount})`;
          return (
            <TouchableOpacity
              key={f}
              style={[styles.filterButton, filter === f && styles.filterButtonActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#cba6f7" />
        </View>
      ) : (
        <FlatList
          data={filteredUsers}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <Text style={styles.emptyText}>Aucun utilisateur trouvé.</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, paddingTop: Platform.OS === 'ios' ? 58 : 32 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, marginBottom: 16 },
  headerLabel: { color: '#cba6f7', fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 2 },
  title: { color: '#cba6f7', fontSize: 28, fontWeight: '900' },
  logoutButton: { padding: 10, backgroundColor: 'rgba(255, 69, 58, 0.12)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255, 69, 58, 0.25)' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    marginHorizontal: 24,
    marginBottom: 14,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 14 },
  filterContainer: { flexDirection: 'row', paddingHorizontal: 24, marginBottom: 16, gap: 10 },
  filterButton: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.surface, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  filterButtonActive: { backgroundColor: 'rgba(203, 166, 247, 0.14)', borderColor: '#cba6f7' },
  filterText: { color: colors.textSecondary, fontWeight: 'bold', fontSize: 12 },
  filterTextActive: { color: '#cba6f7' },
  listContainer: { paddingHorizontal: 24, paddingBottom: 24, gap: 14 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.border },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  userInfo: { flex: 1 },
  userName: { color: colors.text, fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
  userPhone: { color: colors.textSecondary, fontSize: 14 },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeManager: { backgroundColor: 'rgba(0, 240, 255, 0.12)' },
  textManager: { color: colors.secondary, fontWeight: 'bold', fontSize: 12 },
  badgeClient: { backgroundColor: 'rgba(212, 255, 0, 0.12)' },
  textClient: { color: colors.primary, fontWeight: 'bold', fontSize: 12 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  dateText: { color: colors.textSecondary, fontSize: 12 },
  deleteButton: { padding: 8, backgroundColor: 'rgba(255, 69, 58, 0.12)', borderRadius: 8 },
  emptyText: { color: colors.textSecondary, textAlign: 'center', marginTop: 40, fontSize: 16 },
});
