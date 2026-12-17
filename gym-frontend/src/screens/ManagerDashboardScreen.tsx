import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  RefreshControl,
  Modal,
  Platform,
} from 'react-native';

import { useFocusEffect } from '@react-navigation/native';
import { Camera, CameraView } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../theme/colors';
import { AuthContext } from '../context/AuthContext';
import { Training } from '../types/data';
import { ManagerTabScreenProps } from '../types/navigation';
import { TrainingCard } from '../components/TrainingCard';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { useAlert } from '../components/CustomAlert';
import { API_URL } from '../config';

type Props = ManagerTabScreenProps<'Dashboard'>;

interface ManagerStats {
  paidCount: number;
  pendingCount: number;
  expiredCount: number;
  totalMembers: number;
  todayCheckIns: number;
  unreadNotifications: number;
}

export default function ManagerDashboardScreen({ navigation }: Props) {
  const { authState } = useContext(AuthContext);
  const { showAlert, AlertComponent } = useAlert();

  const [trainings, setTrainings] = useState<Training[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [firstName, setFirstName] = useState<string>('');
  const [stats, setStats] = useState<ManagerStats>({
    paidCount: 0,
    pendingCount: 0,
    expiredCount: 0,
    totalMembers: 0,
    todayCheckIns: 0,
    unreadNotifications: 0,
  });

  // Check-in Modal
  const [checkInModalVisible, setCheckInModalVisible] = useState(false);
  const [cameraPermission, setCameraPermission] = useState<boolean | null>(null);
  const [checkInScanned, setCheckInScanned] = useState(false);
  const [manualMemberQrId, setManualMemberQrId] = useState('');
  const [checkInSubmitting, setCheckInSubmitting] = useState(false);

  // Add Training Modal
  const [addTrainingModalVisible, setAddTrainingModalVisible] = useState(false);
  const [newTrainingName, setNewTrainingName] = useState('');
  const [newTrainingDesc, setNewTrainingDesc] = useState('');
  const [creatingTraining, setCreatingTraining] = useState(false);

  const fetchTrainings = async (isRefresh = false) => {
    if (!authState.jwt) return;

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const headers = { Authorization: `Bearer ${authState.jwt}` };
      let res = await fetch(`${API_URL}/trainings`, { headers });
      let data = await res.json();

      if (!Array.isArray(data)) {
        res = await fetch(`${API_URL}/client/trainings`, { headers });
        data = await res.json();
      }

      setTrainings(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Erreur récupération trainings:', e);
      setTrainings([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchStatsAndProfile = async () => {
    if (!authState.jwt) return;
    const headers = { Authorization: `Bearer ${authState.jwt}` };

    try {
      const [profileRes, statsRes] = await Promise.all([
        fetch(`${API_URL}/manager/profile`, { headers }),
        fetch(`${API_URL}/manager/stats`, { headers }),
      ]);

      if (profileRes.ok) {
        const data = await profileRes.json();
        setProfileImageUrl(data?.profileImageUrl || null);
        setFirstName(data?.firstName || '');
      }

      if (statsRes.ok) {
        const s = await statsRes.json();
        setStats(s);
      }
    } catch (e) {
      console.error('Erreur récupération profil/stats:', e);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      fetchStatsAndProfile();
    }, [authState.jwt])
  );

  useEffect(() => {
    fetchTrainings();
  }, [authState.jwt]);

  const handleToggle = async (id: number) => {
    const previousTrainings = [...trainings];

    setTrainings((prev) =>
      prev.map((training) =>
        training.id === id ? { ...training, active: !training.active } : training
      )
    );

    try {
      const response = await fetch(`${API_URL}/trainings/${id}/toggle`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${authState.jwt}` },
      });

      if (!response.ok) {
        throw new Error('Impossible de modifier le statut');
      }
    } catch (e) {
      console.error('Erreur toggle training:', e);
      setTrainings(previousTrainings);
      showAlert({
        type: 'error',
        title: 'Erreur',
        message: 'Impossible de modifier le statut du programme.',
      });
    }
  };

  const openCheckInModal = async () => {
    setCheckInScanned(false);
    setManualMemberQrId('');
    setCheckInModalVisible(true);
    try {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setCameraPermission(status === 'granted');
    } catch {
      setCameraPermission(false);
    }
  };

  const performMemberCheckIn = async (qrCodeId: string) => {
    const trimmed = qrCodeId.trim();
    if (!trimmed) {
      showAlert({
        type: 'warning',
        title: 'Code requis',
        message: "Veuillez scanner ou saisir l'ID QR du membre.",
      });
      return;
    }

    setCheckInSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/manager/checkin/${encodeURIComponent(trimmed)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authState.jwt}` },
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setCheckInModalVisible(false);
        showAlert({
          type: 'success',
          title: 'Entrée validée ✅',
          message: data?.message || 'Check-in enregistré avec succès.',
        });
        fetchStatsAndProfile();
      } else {
        showAlert({
          type: 'error',
          title: 'Accès refusé',
          message: data?.message || 'QR Code invalide ou abonnement inactif.',
          buttons: [{ text: 'OK', onPress: () => setCheckInScanned(false) }],
        });
      }
    } catch {
      showAlert({
        type: 'error',
        title: 'Erreur réseau',
        message: 'Impossible de joindre le serveur.',
      });
    } finally {
      setCheckInSubmitting(false);
    }
  };

  const handleCreateTraining = async () => {
    if (!newTrainingName.trim()) {
      showAlert({
        type: 'warning',
        title: 'Nom requis',
        message: "Veuillez saisir le nom de l'activité ou du cours.",
      });
      return;
    }

    setCreatingTraining(true);
    try {
      const res = await fetch(`${API_URL}/trainings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authState.jwt}`,
        },
        body: JSON.stringify({
          name: newTrainingName.trim(),
          description: newTrainingDesc.trim(),
          active: true,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setAddTrainingModalVisible(false);
        setNewTrainingName('');
        setNewTrainingDesc('');
        fetchTrainings(true);
        showAlert({
          type: 'success',
          title: 'Programme ajouté',
          message: `${data.name || 'Le cours'} a été ajouté à votre salle.`,
        });
      } else {
        showAlert({
          type: 'error',
          title: 'Erreur',
          message: data?.message || "Impossible de créer l'activité.",
        });
      }
    } catch {
      showAlert({
        type: 'error',
        title: 'Erreur réseau',
        message: 'Impossible de joindre le serveur.',
      });
    } finally {
      setCreatingTraining(false);
    }
  };

  const totalTrainings = trainings.length;
  const activeTrainings = trainings.filter((training) => training.active).length;

  const handleRefresh = () => {
    fetchTrainings(true);
    fetchStatsAndProfile();
  };

  const renderHeader = () => (
    <>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.greetingRow}>
            <Text style={styles.greetingSmall}>ESPACE MANAGER</Text>
            <View style={styles.statusDot} />
          </View>

          <Text style={styles.title} numberOfLines={1}>
            {firstName ? `Bonjour, ${firstName}` : 'Salles & Cours'}
          </Text>

          <Text style={styles.subtitle}>
            Pilotez vos adhérents, check-ins et programmes.
          </Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.iconButton}
            activeOpacity={0.75}
            onPress={() => (navigation as any).navigate('Notifications')}
          >
            <Ionicons name="notifications-outline" size={22} color={colors.secondary} />
            {stats.unreadNotifications > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationBadgeText}>
                  {stats.unreadNotifications > 9 ? '9+' : stats.unreadNotifications}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.profileButton}
            activeOpacity={0.8}
            onPress={() => (navigation as any).navigate('ManagerProfile')}
          >
            {profileImageUrl ? (
              <Image source={{ uri: profileImageUrl }} style={styles.profileImage} />
            ) : (
              <View style={styles.profilePlaceholder}>
                <Ionicons name="person" size={21} color={colors.primary} />
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.headerLine}>
        <View style={styles.headerLineActive} />
      </View>

      <View style={styles.statsContainer}>
        <TouchableOpacity style={styles.statCard} onPress={() => navigation.navigate('Members')} activeOpacity={0.85}>
          <View style={styles.statIcon}>
            <Ionicons name="people-outline" size={20} color={colors.primary} />
          </View>
          <Text style={styles.statValue}>{stats.paidCount}</Text>
          <Text style={styles.statLabel}>ABONNÉS</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.statCard} onPress={() => navigation.navigate('Members')} activeOpacity={0.85}>
          <View style={styles.statIcon}>
            <Ionicons name="time-outline" size={20} color="#FFB347" />
          </View>
          <Text style={[styles.statValue, stats.pendingCount > 0 && { color: '#FFB347' }]}>
            {stats.pendingCount}
          </Text>
          <Text style={styles.statLabel}>EN ATTENTE</Text>
        </TouchableOpacity>

        <View style={styles.statCard}>
          <View style={styles.statIcon}>
            <Ionicons name="enter-outline" size={20} color={colors.secondary} />
          </View>
          <Text style={styles.statValue}>{stats.todayCheckIns}</Text>
          <Text style={styles.statLabel}>ENTRÉES JOUR</Text>
        </View>
      </View>

      <View style={styles.quickActionsRow}>
        <TouchableOpacity style={styles.quickActionPrimary} onPress={openCheckInModal} activeOpacity={0.85}>
          <Ionicons name="scan-outline" size={18} color="#090A0F" />
          <Text style={styles.quickActionPrimaryText}>Check-in client</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickActionSecondary}
          onPress={() => setAddTrainingModalVisible(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="add-circle-outline" size={18} color={colors.secondary} />
          <Text style={styles.quickActionSecondaryText}>Nouveau cours</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Vos entraînements</Text>
          <Text style={styles.sectionSubtitle}>
            {activeTrainings}/{totalTrainings} programmes actifs
          </Text>
        </View>

        <View style={styles.countBadge}>
          <Text style={styles.countBadgeText}>{totalTrainings}</Text>
        </View>
      </View>
    </>
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconContainer}>
        <Ionicons name="barbell-outline" size={38} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>Aucun entraînement</Text>
      <Text style={styles.emptyText}>
        Ajoutez un premier programme avec le bouton "Nouveau cours".
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {AlertComponent}

      {loading ? (
        <View style={styles.loadingContainer}>
          <View style={styles.loadingIcon}>
            <Ionicons name="barbell-outline" size={30} color={colors.primary} />
          </View>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Chargement de votre espace...</Text>
        </View>
      ) : (
        <FlatList
          data={trainings}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <TrainingCard training={item} isManager onToggleActive={handleToggle} />
          )}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={[
            styles.listContent,
            trainings.length === 0 && styles.listContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        />
      )}

      {/* MODAL CHECK-IN CLIENT */}
      <Modal visible={checkInModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Check-in Adhérent</Text>
            <Text style={styles.modalSubtitle}>
              Scannez le Pass QR du membre ou saisissez son identifiant QR.
            </Text>

            {cameraPermission === true ? (
              <View style={styles.scannerBox}>
                <CameraView
                  onBarcodeScanned={
                    checkInScanned
                      ? undefined
                      : ({ data }) => {
                          setCheckInScanned(true);
                          performMemberCheckIn(data);
                        }
                  }
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  style={StyleSheet.absoluteFillObject}
                />
              </View>
            ) : (
              <View style={styles.scannerPlaceholder}>
                <Ionicons name="qr-code-outline" size={36} color={colors.primary} />
                <Text style={styles.scannerPlaceholderText}>
                  {Platform.OS === 'web'
                    ? 'Saisissez le code QR du client ci-dessous'
                    : 'Caméra non autorisée — saisissez le code ci-dessous'}
                </Text>
              </View>
            )}

            <Input
              placeholder="ID QR du membre..."
              value={manualMemberQrId}
              onChangeText={setManualMemberQrId}
              autoCapitalize="none"
            />
            <Button
              title="VALIDER L'ENTRÉE"
              onPress={() => performMemberCheckIn(manualMemberQrId)}
              loading={checkInSubmitting}
            />
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setCheckInModalVisible(false)}>
              <Text style={styles.modalCloseText}>Fermer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL NOUVEAU COURS */}
      <Modal visible={addTrainingModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Nouveau programme</Text>
            <Text style={styles.modalSubtitle}>
              Ajoutez une activité visible par vos adhérents.
            </Text>

            <Input
              placeholder="Nom (ex: Boxe, Pilates, Cardio...)"
              value={newTrainingName}
              onChangeText={setNewTrainingName}
            />
            <Input
              placeholder="Description (horaires, coach, objectifs...)"
              value={newTrainingDesc}
              onChangeText={setNewTrainingDesc}
            />

            <Button
              title="AJOUTER LE COURS"
              onPress={handleCreateTraining}
              loading={creatingTraining}
            />
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setAddTrainingModalVisible(false)}>
              <Text style={styles.modalCloseText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20, paddingTop: Platform.OS === 'ios' ? 58 : 28 },
  listContent: { paddingBottom: 30 },
  listContentEmpty: { flexGrow: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  headerLeft: { flex: 1, paddingRight: 14 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  greetingSmall: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginLeft: 8 },
  title: { color: colors.secondary, fontSize: 25, fontWeight: '900', letterSpacing: 0.2 },
  subtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 5, lineHeight: 18 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationBadgeText: { color: colors.background, fontSize: 9, fontWeight: '900' },
  profileButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  profileImage: { width: 42, height: 42, borderRadius: 13 },
  profilePlaceholder: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  headerLine: { height: 1, backgroundColor: colors.border, marginBottom: 18, overflow: 'hidden' },
  headerLineActive: { width: 55, height: 2, backgroundColor: colors.primary },
  statsContainer: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    minHeight: 102,
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(212, 255, 0, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
  },
  statValue: { color: colors.secondary, fontSize: 22, fontWeight: '900' },
  statLabel: { color: colors.textSecondary, fontSize: 9, fontWeight: '800', letterSpacing: 1, marginTop: 2 },
  quickActionsRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  quickActionPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 13,
    borderRadius: 14,
  },
  quickActionPrimaryText: { color: '#090A0F', fontWeight: '900', fontSize: 13 },
  quickActionSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.35)',
    paddingVertical: 13,
    borderRadius: 14,
  },
  quickActionSecondaryText: { color: colors.secondary, fontWeight: '800', fontSize: 13 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  sectionTitle: { color: colors.secondary, fontSize: 19, fontWeight: '900' },
  sectionSubtitle: { color: colors.textSecondary, fontSize: 11, marginTop: 4 },
  countBadge: {
    minWidth: 34,
    height: 30,
    paddingHorizontal: 9,
    borderRadius: 10,
    backgroundColor: 'rgba(212, 255, 0, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(212, 255, 0, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: { color: colors.primary, fontSize: 12, fontWeight: '900' },
  loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
  loadingIcon: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  loadingText: { color: colors.textSecondary, fontSize: 12, marginTop: 12 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30, paddingBottom: 80 },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: 'rgba(212, 255, 0, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(212, 255, 0, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  emptyTitle: { color: colors.secondary, fontSize: 18, fontWeight: '900', marginBottom: 7 },
  emptyText: { color: colors.textSecondary, fontSize: 12, lineHeight: 19, textAlign: 'center', maxWidth: 280 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(9, 10, 15, 0.88)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalCard: { width: '100%', maxWidth: 400, backgroundColor: colors.surface, borderRadius: 24, padding: 22, borderWidth: 1, borderColor: colors.border },
  modalTitle: { color: colors.text, fontSize: 20, fontWeight: '900', textAlign: 'center', marginBottom: 6 },
  modalSubtitle: { color: colors.textSecondary, fontSize: 13, textAlign: 'center', marginBottom: 16, lineHeight: 18 },
  scannerBox: { width: '100%', height: 200, borderRadius: 16, overflow: 'hidden', borderWidth: 2, borderColor: colors.primary, marginBottom: 14 },
  scannerPlaceholder: {
    backgroundColor: colors.background,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  scannerPlaceholderText: { color: colors.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 8 },
  modalCloseBtn: { paddingVertical: 12, alignItems: 'center' },
  modalCloseText: { color: colors.textSecondary, fontWeight: '700', fontSize: 14 },
});
