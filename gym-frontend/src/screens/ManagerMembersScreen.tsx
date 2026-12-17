import React, { useState, useCallback, useContext, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity, TextInput, Modal, Linking, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { AuthContext } from '../context/AuthContext';
import { ManagerTabScreenProps } from '../types/navigation';
import { API_URL } from '../config';
import { useAlert } from '../components/CustomAlert';

type Props = ManagerTabScreenProps<'Members'>;
type MemberTab = 'PENDING' | 'PAID' | 'EXPIRED' | 'ALL';

const DURATION_OPTIONS = [
  { label: '1 mois', days: 30 },
  { label: '3 mois', days: 90 },
  { label: '1 an', days: 365 },
];

const MemberCardItem = ({
  item,
  requestAction,
}: {
  item: any;
  requestAction: (type: 'ACCEPT' | 'REFUSE' | 'DELETE', id: number, name: string) => void;
}) => {
  const [expanded, setExpanded] = useState(false);

  const getStatusMeta = (status: string) => {
    switch (status) {
      case 'PENDING':
        return { label: 'En attente', color: '#FFB347', bg: 'rgba(255, 179, 71, 0.14)' };
      case 'PAID':
        return { label: 'À jour', color: colors.success, bg: 'rgba(48, 209, 88, 0.14)' };
      case 'EXPIRED':
        return { label: 'Expiré', color: colors.error, bg: 'rgba(255, 69, 58, 0.14)' };
      default:
        return { label: status || 'Inconnu', color: colors.textSecondary, bg: 'rgba(154, 158, 179, 0.14)' };
    }
  };

  const statusMeta = getStatusMeta(item.paymentStatus);

  return (
    <TouchableOpacity style={styles.memberCard} onPress={() => setExpanded(!expanded)} activeOpacity={0.85}>
      <View style={styles.memberHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.memberName}>{item.firstName} {item.lastName}</Text>
          <Text style={styles.memberPhone}>{item.phoneNumber}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 8 }}>
          <View style={[styles.badge, { backgroundColor: statusMeta.bg }]}>
            <Text style={[styles.badgeText, { color: statusMeta.color }]}>
              {statusMeta.label}
            </Text>
          </View>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
        </View>
      </View>

      {expanded && (
        <View style={styles.expandedContent}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Inscrit le :</Text>
            <Text style={styles.infoValue}>{new Date(item.createdAt).toLocaleDateString()}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Fin d'abonnement :</Text>
            <Text style={styles.infoValue}>
              {item.subscriptionEndDate ? new Date(item.subscriptionEndDate).toLocaleDateString() : 'Non défini'}
            </Text>
          </View>

          <View style={styles.actionsDivider} />

          <Text style={styles.actionsTitle}>Gérer le membre</Text>
          <View style={styles.iconButtonsRow}>
            <TouchableOpacity
              style={[styles.iconButton, styles.iconAccept]}
              onPress={() => requestAction('ACCEPT', item.id, `${item.firstName} ${item.lastName}`)}
            >
              <Feather name="check" size={20} color={colors.success} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconButton, styles.iconRefuse]}
              onPress={() => requestAction('REFUSE', item.id, `${item.firstName} ${item.lastName}`)}
            >
              <Feather name="x" size={20} color={colors.error} />
            </TouchableOpacity>

            {item.phoneNumber ? (
              <TouchableOpacity
                style={[styles.iconButton, styles.iconCall]}
                onPress={() => Linking.openURL(`tel:${item.phoneNumber}`).catch(() => {})}
              >
                <Ionicons name="call-outline" size={20} color={colors.secondary} />
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[styles.iconButton, styles.iconDelete]}
              onPress={() => requestAction('DELETE', item.id, `${item.firstName} ${item.lastName}`)}
            >
              <Feather name="trash-2" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
};

export default function ManagerMembersScreen({ navigation }: Props) {
  const { authState } = useContext(AuthContext);
  const { showAlert, AlertComponent } = useAlert();
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<MemberTab>('PENDING');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [modalData, setModalData] = useState<{
    visible: boolean;
    type: 'ACCEPT' | 'REFUSE' | 'DELETE';
    memberId: number;
    memberName: string;
  } | null>(null);
  const [visibleCount, setVisibleCount] = useState(10);

  useEffect(() => {
    setVisibleCount(10);
  }, [activeTab, searchQuery]);

  const fetchMembers = async () => {
    try {
      const res = await fetch(`${API_URL}/manager/members`, {
        headers: { Authorization: `Bearer ${authState.jwt}` },
      });
      const data = await res.json();
      setMembers(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchMembers();
    }, [authState.jwt])
  );

  const confirmAction = async () => {
    if (!modalData) return;
    const { type, memberId } = modalData;
    const durationDays = selectedDays;
    setModalData(null);

    if (type === 'DELETE') {
      try {
        const res = await fetch(`${API_URL}/manager/members/${memberId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authState.jwt}` },
        });
        if (res.ok) {
          fetchMembers();
        } else {
          showAlert({ type: 'error', title: 'Erreur', message: 'Impossible de supprimer ce membre.' });
        }
      } catch {
        showAlert({ type: 'error', title: 'Erreur réseau', message: 'Impossible de joindre le serveur.' });
      }
    } else {
      const status = type === 'ACCEPT' ? 'PAID' : 'EXPIRED';
      try {
        const res = await fetch(`${API_URL}/manager/members/${memberId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authState.jwt}`,
          },
          body: JSON.stringify(type === 'ACCEPT' ? { status, durationDays } : { status }),
        });
        if (res.ok) {
          fetchMembers();
        } else {
          const err = await res.text();
          showAlert({ type: 'error', title: 'Erreur', message: err || 'Mise à jour impossible.' });
        }
      } catch {
        showAlert({ type: 'error', title: 'Erreur réseau', message: 'Impossible de joindre le serveur.' });
      }
    }
  };

  const requestAction = (type: 'ACCEPT' | 'REFUSE' | 'DELETE', memberId: number, memberName: string) => {
    setSelectedDays(30);
    setModalData({ visible: true, type, memberId, memberName });
  };

  const pendingCount = members.filter((m) => m.paymentStatus === 'PENDING').length;
  const paidCount = members.filter((m) => m.paymentStatus === 'PAID').length;
  const expiredCount = members.filter((m) => m.paymentStatus === 'EXPIRED').length;

  let displayedMembers = members;
  if (activeTab !== 'ALL') {
    displayedMembers = members.filter((m) => m.paymentStatus === activeTab);
  }

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    displayedMembers = displayedMembers.filter(
      (m) =>
        (m.firstName && m.firstName.toLowerCase().includes(q)) ||
        (m.lastName && m.lastName.toLowerCase().includes(q)) ||
        (m.phoneNumber && m.phoneNumber.includes(q))
    );
  }

  const hasMore = displayedMembers.length > visibleCount;
  const paginatedMembers = displayedMembers.slice(0, visibleCount);

  const renderModalContent = () => {
    if (!modalData) return null;
    let title = '';
    let subtitle = '';
    let btnText = '';
    let btnStyle: any = {};
    let iconName: any = 'help-circle';

    if (modalData.type === 'ACCEPT') {
      title = 'Valider le paiement ?';
      subtitle = `Sélectionnez la durée d'abonnement à accorder à ${modalData.memberName}.`;
      btnText = `Valider (${DURATION_OPTIONS.find((d) => d.days === selectedDays)?.label || '1 mois'})`;
      btnStyle = styles.modalBtnAccept;
      iconName = 'check-circle';
    } else if (modalData.type === 'REFUSE') {
      title = 'Refuser la demande ?';
      subtitle = `L'abonnement de ${modalData.memberName} passera en expiré.`;
      btnText = 'Oui, Refuser';
      btnStyle = styles.modalBtnRefuse;
      iconName = 'x-circle';
    } else {
      title = 'Supprimer le membre ?';
      subtitle = `Attention, cette action supprimera définitivement ${modalData.memberName} du système !`;
      btnText = 'Oui, Supprimer';
      btnStyle = styles.modalBtnDelete;
      iconName = 'trash-2';
    }

    return (
      <View style={styles.modalContent}>
        <Feather
          name={iconName}
          size={44}
          color={modalData.type === 'ACCEPT' ? colors.primary : colors.error}
          style={{ marginBottom: 14 }}
        />
        <Text style={styles.modalTitle}>{title}</Text>
        <Text style={styles.modalSubtitle}>{subtitle}</Text>

        {modalData.type === 'ACCEPT' && (
          <View style={styles.durationRow}>
            {DURATION_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.days}
                style={[styles.durationChip, selectedDays === opt.days && styles.durationChipActive]}
                onPress={() => setSelectedDays(opt.days)}
              >
                <Text style={[styles.durationText, selectedDays === opt.days && styles.durationTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <TouchableOpacity style={[styles.modalBtn, btnStyle]} onPress={confirmAction}>
          <Text style={[styles.modalBtnText, modalData.type !== 'ACCEPT' && { color: colors.text }]}>{btnText}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setModalData(null)}>
          <Text style={styles.modalBtnCancelText}>Annuler</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const tabs: Array<{ key: MemberTab; label: string }> = [
    { key: 'PENDING', label: `Demandes (${pendingCount})` },
    { key: 'PAID', label: `Actifs (${paidCount})` },
    { key: 'EXPIRED', label: `Expirés (${expiredCount})` },
    { key: 'ALL', label: `Tous (${members.length})` },
  ];

  return (
    <View style={styles.container}>
      {AlertComponent}
      <Text style={styles.headerLabel}>GESTION SALLE</Text>
      <Text style={styles.title}>Membres de la salle</Text>

      <View style={styles.searchContainer}>
        <Feather name="search" size={18} color={colors.textSecondary} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher un nom ou un numéro..."
          placeholderTextColor={colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Feather name="x" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.tabContainer}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.activeTab]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text style={[styles.tabText, activeTab === tab.key && styles.activeTabText]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ flex: 1 }} />
      ) : (
        <FlatList
          data={paginatedMembers}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => <MemberCardItem item={item} requestAction={requestAction} />}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={<Text style={styles.emptyText}>Aucun membre trouvé.</Text>}
          ListFooterComponent={
            hasMore ? (
              <TouchableOpacity style={styles.seeMoreBtn} onPress={() => setVisibleCount((c) => c + 10)}>
                <Text style={styles.seeMoreText}>Voir plus</Text>
              </TouchableOpacity>
            ) : null
          }
        />
      )}

      <Modal visible={!!modalData} transparent animationType="fade">
        <View style={styles.modalOverlay}>{renderModalContent()}</View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: 20, paddingTop: Platform.OS === 'ios' ? 58 : 28 },
  headerLabel: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 4 },
  title: { color: colors.secondary, fontSize: 26, fontWeight: '900', marginBottom: 18 },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, color: colors.text, fontSize: 14 },
  memberCard: { backgroundColor: colors.surface, padding: 18, borderRadius: 18, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  memberHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  memberName: { color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 3 },
  memberPhone: { color: colors.textSecondary, fontSize: 13 },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  badgeText: { fontWeight: '800', fontSize: 11 },
  emptyText: { color: colors.textSecondary, textAlign: 'center', marginTop: 40 },
  iconButtonsRow: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  iconButton: { padding: 10, borderRadius: 12, borderWidth: 1 },
  iconAccept: { backgroundColor: 'rgba(48, 209, 88, 0.12)', borderColor: 'rgba(48, 209, 88, 0.35)' },
  iconRefuse: { backgroundColor: 'rgba(255, 69, 58, 0.12)', borderColor: 'rgba(255, 69, 58, 0.35)' },
  iconCall: { backgroundColor: 'rgba(0, 240, 255, 0.1)', borderColor: 'rgba(0, 240, 255, 0.3)' },
  iconDelete: { backgroundColor: 'rgba(255, 255, 255, 0.05)', borderColor: colors.border },
  tabContainer: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 14, padding: 4, marginBottom: 18, borderWidth: 1, borderColor: colors.border },
  tab: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 10 },
  activeTab: { backgroundColor: colors.primary },
  tabText: { color: colors.textSecondary, fontWeight: '800', fontSize: 11 },
  activeTabText: { color: '#090A0F', fontWeight: '900' },
  expandedContent: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  infoLabel: { color: colors.textSecondary, fontSize: 13 },
  infoValue: { color: colors.text, fontSize: 13, fontWeight: '700' },
  actionsDivider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  actionsTitle: { color: colors.secondary, fontSize: 14, fontWeight: '800', marginBottom: 12, textAlign: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(9, 10, 15, 0.85)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContent: { backgroundColor: colors.surface, padding: 26, borderRadius: 24, width: '100%', maxWidth: 400, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  modalTitle: { color: colors.text, fontSize: 20, fontWeight: '900', marginBottom: 8, textAlign: 'center' },
  modalSubtitle: { color: colors.textSecondary, fontSize: 14, textAlign: 'center', marginBottom: 20, lineHeight: 20 },
  durationRow: { flexDirection: 'row', gap: 8, width: '100%', marginBottom: 20 },
  durationChip: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.background, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  durationChipActive: { backgroundColor: 'rgba(212, 255, 0, 0.14)', borderColor: colors.primary },
  durationText: { color: colors.textSecondary, fontWeight: '700', fontSize: 12 },
  durationTextActive: { color: colors.primary, fontWeight: '900' },
  modalBtn: { width: '100%', paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginBottom: 10 },
  modalBtnText: { color: '#090A0F', fontSize: 15, fontWeight: '900' },
  modalBtnAccept: { backgroundColor: colors.primary },
  modalBtnRefuse: { backgroundColor: colors.error },
  modalBtnDelete: { backgroundColor: colors.error },
  modalBtnCancel: { paddingVertical: 10 },
  modalBtnCancelText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  seeMoreBtn: { padding: 14, backgroundColor: 'rgba(212, 255, 0, 0.1)', borderRadius: 12, alignItems: 'center', marginTop: 8, borderWidth: 1, borderColor: 'rgba(212, 255, 0, 0.25)' },
  seeMoreText: { color: colors.primary, fontWeight: '800', fontSize: 14 },
});
