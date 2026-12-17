import React, { useContext, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView, Modal, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { AuthContext } from '../context/AuthContext';
import { ClientTabScreenProps } from '../types/navigation';
import { API_URL } from '../config';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { useAlert } from '../components/CustomAlert';

type Props = ClientTabScreenProps<'Profile'>;

export default function ClientProfileScreen({ navigation }: Props) {
  const { authState, logout } = useContext(AuthContext);
  const { showAlert, AlertComponent } = useAlert();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [renewing, setRenewing] = useState(false);

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const fetchProfile = async () => {
    try {
      const res = await fetch(`${API_URL}/client/profile`, {
        headers: { Authorization: `Bearer ${authState.jwt}` },
      });
      if (res.ok) {
        const data = await res.json();
        setProfile(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchProfile();
    }, [authState.jwt])
  );

  const getStatusMeta = (status?: string) => {
    switch (status) {
      case 'PENDING':
        return { label: 'En attente', color: '#FFB347', bg: 'rgba(255, 179, 71, 0.14)' };
      case 'PAID':
        return { label: 'Actif', color: colors.success, bg: 'rgba(48, 209, 88, 0.14)' };
      case 'EXPIRED':
        return { label: 'Expiré', color: colors.error, bg: 'rgba(255, 69, 58, 0.14)' };
      default:
        return { label: status || 'Inconnu', color: colors.textSecondary, bg: 'rgba(154, 158, 179, 0.14)' };
    }
  };

  const getRemainingDays = (endDate?: string | null) => {
    if (!endDate) return null;
    const diff = new Date(endDate).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const handleRequestRenew = async () => {
    setRenewing(true);
    try {
      const res = await fetch(`${API_URL}/client/renew`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authState.jwt}`,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showAlert({
          type: 'success',
          title: 'Demande envoyée',
          message: 'Votre demande de renouvellement a été transmise au gérant.',
        });
        fetchProfile();
      } else {
        showAlert({
          type: 'info',
          title: 'Information',
          message: data?.message || 'Impossible de demander un renouvellement.',
        });
      }
    } catch {
      showAlert({
        type: 'error',
        title: 'Erreur réseau',
        message: 'Impossible de joindre le serveur.',
      });
    } finally {
      setRenewing(false);
    }
  };

  const openEditModal = () => {
    setEditFirstName(profile?.firstName || '');
    setEditLastName(profile?.lastName || '');
    setEditPhone(profile?.phoneNumber || '');
    setEditModalVisible(true);
  };

  const handleSaveProfile = async () => {
    if (!editFirstName.trim() || !editLastName.trim() || !editPhone.trim()) {
      showAlert({
        type: 'warning',
        title: 'Champs requis',
        message: 'Veuillez renseigner votre prénom, nom et numéro.',
      });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch(`${API_URL}/client/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authState.jwt}`,
        },
        body: JSON.stringify({
          firstName: editFirstName.trim(),
          lastName: editLastName.trim(),
          phoneNumber: editPhone.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setEditModalVisible(false);
        showAlert({
          type: 'success',
          title: 'Profil mis à jour',
          message: 'Vos informations ont été enregistrées.',
        });
        fetchProfile();
      } else {
        showAlert({
          type: 'error',
          title: 'Erreur',
          message: data?.message || 'Mise à jour impossible.',
        });
      }
    } catch {
      showAlert({
        type: 'error',
        title: 'Erreur réseau',
        message: 'Impossible de joindre le serveur.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = () => {
    showAlert({
      type: 'warning',
      title: 'Déconnexion',
      message: 'Voulez-vous vraiment vous déconnecter ?',
      buttons: [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Se déconnecter', style: 'destructive', onPress: () => { void logout(); } },
      ],
    });
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const statusMeta = getStatusMeta(profile?.paymentStatus);
  const daysLeft = getRemainingDays(profile?.subscriptionEndDate);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      {AlertComponent}

      <View style={styles.topRow}>
        <View>
          <Text style={styles.headerLabel}>ESPACE MEMBRE</Text>
          <Text style={styles.title}>Mon Profil</Text>
        </View>
        <TouchableOpacity style={styles.editBtn} onPress={openEditModal}>
          <Feather name="edit-2" size={18} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {profile && (
        <>
          <View style={styles.card}>
            <View style={styles.header}>
              <View style={styles.avatar}>
                <Feather name="user" size={32} color={colors.primary} />
              </View>
              <View style={styles.headerInfo}>
                <Text style={styles.name}>{profile.firstName} {profile.lastName}</Text>
                <Text style={styles.phone}>{profile.phoneNumber}</Text>
                {profile.manager && (
                  <Text style={styles.gymName}>
                    Salle : {profile.manager.firstName} {profile.manager.lastName}
                  </Text>
                )}
              </View>
              <View style={[styles.badge, { backgroundColor: statusMeta.bg }]}>
                <Text style={[styles.badgeText, { color: statusMeta.color }]}>{statusMeta.label}</Text>
              </View>
            </View>

            <View style={styles.statsStrip}>
              <View style={styles.statBox}>
                <Text style={styles.statVal}>{profile.monthlyCheckIns ?? 0}</Text>
                <Text style={styles.statLbl}>Ce mois</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={styles.statVal}>{profile.totalCheckIns ?? 0}</Text>
                <Text style={styles.statLbl}>Séances</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={[styles.statVal, { color: daysLeft !== null && daysLeft <= 3 ? colors.error : colors.primary }]}>
                  {daysLeft !== null ? (daysLeft > 0 ? `J-${daysLeft}` : '0j') : '—'}
                </Text>
                <Text style={styles.statLbl}>Restants</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Feather name="calendar" size={18} color={colors.textSecondary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Inscrit depuis le</Text>
                <Text style={styles.infoValue}>{new Date(profile.createdAt).toLocaleDateString()}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Feather name="clock" size={18} color={colors.textSecondary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Fin d'abonnement</Text>
                <Text style={styles.infoValue}>
                  {profile.subscriptionEndDate ? new Date(profile.subscriptionEndDate).toLocaleDateString() : 'Non défini'}
                </Text>
              </View>
            </View>

            {profile.paymentStatus !== 'PENDING' && (
              <Button
                title={profile.paymentStatus === 'EXPIRED' ? 'RENOUVELER MON ABONNEMENT' : 'DEMANDER UN RENOUVELLEMENT'}
                variant={profile.paymentStatus === 'EXPIRED' ? 'primary' : 'secondary'}
                loading={renewing}
                onPress={handleRequestRenew}
                style={{ marginTop: 8 }}
              />
            )}
          </View>

          <View style={styles.historyCard}>
            <View style={styles.historyHeader}>
              <Ionicons name="fitness-outline" size={20} color={colors.primary} />
              <Text style={styles.historyTitle}>Dernières présences</Text>
            </View>

            {Array.isArray(profile.checkIns) && profile.checkIns.length > 0 ? (
              profile.checkIns.map((ci: { id: number; timestamp: string }) => (
                <View key={ci.id} style={styles.historyItem}>
                  <View style={styles.historyDot} />
                  <Text style={styles.historyDate}>
                    {new Date(ci.timestamp).toLocaleDateString()} à{' '}
                    {new Date(ci.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                  <Text style={styles.historyTag}>Validée</Text>
                </View>
              ))
            ) : (
              <Text style={styles.historyEmpty}>Aucune séance enregistrée pour le moment.</Text>
            )}
          </View>
        </>
      )}

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Feather name="log-out" size={20} color={colors.error} style={{ marginRight: 8 }} />
        <Text style={styles.logoutText}>DÉCONNEXION</Text>
      </TouchableOpacity>

      <Modal visible={editModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Modifier mon profil</Text>
            <Input placeholder="Prénom" value={editFirstName} onChangeText={setEditFirstName} />
            <Input placeholder="Nom" value={editLastName} onChangeText={setEditLastName} />
            <Input
              placeholder="Numéro de téléphone"
              value={editPhone}
              onChangeText={setEditPhone}
              keyboardType="phone-pad"
              autoCapitalize="none"
            />
            <Button title="ENREGISTRER" onPress={handleSaveProfile} loading={savingProfile} />
            <TouchableOpacity style={styles.modalCancel} onPress={() => setEditModalVisible(false)}>
              <Text style={styles.modalCancelText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: 24, paddingTop: Platform.OS === 'ios' ? 56 : 28, paddingBottom: 36 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  headerLabel: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.5, marginBottom: 2 },
  title: { color: colors.text, fontSize: 28, fontWeight: '900' },
  editBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    padding: 20,
    borderRadius: 24,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(212, 255, 0, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: 'rgba(212, 255, 0, 0.25)',
  },
  headerInfo: { flex: 1, paddingRight: 8 },
  name: { color: colors.text, fontSize: 19, fontWeight: '800', marginBottom: 2 },
  phone: { color: colors.textSecondary, fontSize: 14 },
  gymName: { color: colors.secondary, fontSize: 12, fontWeight: '700', marginTop: 3 },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  badgeText: { fontWeight: '800', fontSize: 11 },
  statsStrip: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statVal: { color: colors.text, fontSize: 18, fontWeight: '900' },
  statLbl: { color: colors.textSecondary, fontSize: 11, marginTop: 2 },
  statDivider: { width: 1, backgroundColor: colors.border },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 16 },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  infoIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  infoContent: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoLabel: { color: colors.textSecondary, fontSize: 13 },
  infoValue: { color: colors.text, fontSize: 13, fontWeight: '700' },
  historyCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: colors.border,
  },
  historyHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  historyTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  historyItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  historyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success, marginRight: 10 },
  historyDate: { flex: 1, color: colors.textSecondary, fontSize: 13 },
  historyTag: { color: colors.success, fontSize: 11, fontWeight: '800' },
  historyEmpty: { color: colors.textSecondary, fontSize: 13 },
  logoutButton: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 69, 58, 0.1)',
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 69, 58, 0.3)',
  },
  logoutText: { color: colors.error, fontWeight: '800', fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(9, 10, 15, 0.85)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalBox: { width: '100%', maxWidth: 400, backgroundColor: colors.surface, borderRadius: 24, padding: 24, borderWidth: 1, borderColor: colors.border },
  modalTitle: { color: colors.text, fontSize: 20, fontWeight: '900', marginBottom: 18, textAlign: 'center' },
  modalCancel: { paddingVertical: 14, alignItems: 'center' },
  modalCancelText: { color: colors.textSecondary, fontWeight: '700', fontSize: 15 },
});
