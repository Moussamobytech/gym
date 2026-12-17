import React, { useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../theme/colors';
import { AuthContext } from '../context/AuthContext';
import { ManagerTabScreenProps } from '../types/navigation';
import { FRONTEND_URL } from '../config';
import { useAlert } from '../components/CustomAlert';

type Props = ManagerTabScreenProps<'QRCode'>;

export default function ManagerQRCodeScreen({ navigation }: Props) {
  const { authState } = useContext(AuthContext);
  const { showAlert, AlertComponent } = useAlert();

  const managerCode = authState.qrCodeId || 'invalid-code';
  const qrValue = `${FRONTEND_URL}/?managerId=${managerCode}`;

  const handleCopy = async (value: string, label: string) => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        showAlert({
          type: 'success',
          title: 'Copié !',
          message: `${label} copié dans le presse-papiers.`,
        });
        return;
      }
    } catch {}
    showAlert({
      type: 'info',
      title: label,
      message: value,
    });
  };

  return (
    <View style={styles.container}>
      {AlertComponent}
      <ScrollView contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerLabel}>ESPACE MANAGER</Text>
            <Text style={styles.title}>Code de votre salle</Text>
            <Text style={styles.subtitle}>
              Permettez à vos clients de rejoindre facilement votre salle en scannant ce QR Code.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons name="qr-code-outline" size={24} color={colors.primary} />
          </View>
        </View>

        <View style={styles.separator}>
          <View style={styles.separatorActive} />
        </View>

        <View style={styles.qrSection}>
          <View style={styles.qrCard}>
            <View style={styles.qrHeader}>
              <View style={styles.qrHeaderIcon}>
                <Ionicons name="scan-outline" size={18} color={colors.primary} />
              </View>

              <View style={styles.qrHeaderText}>
                <Text style={styles.qrTitle}>QR CODE D'ACCÈS</Text>
                <Text style={styles.qrSubtitle}>À scanner par vos clients</Text>
              </View>
            </View>

            <View style={styles.qrWrapper}>
              <View style={styles.qrInner}>
                <QRCode
                  value={qrValue}
                  size={220}
                  color={colors.background}
                  backgroundColor={colors.text}
                />
              </View>
            </View>

            <View style={styles.statusContainer}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>Code actif</Text>
            </View>

            <Text style={styles.codeIdText} selectable>
              ID Salle : {managerCode}
            </Text>

            <View style={styles.copyButtonsRow}>
              <TouchableOpacity
                style={styles.copyButtonPrimary}
                onPress={() => handleCopy(qrValue, "Lien d'inscription")}
              >
                <Ionicons name="link-outline" size={16} color="#090A0F" />
                <Text style={styles.copyButtonPrimaryText}>Copier le lien</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.copyButtonSecondary}
                onPress={() => handleCopy(managerCode, 'Identifiant de la salle')}
              >
                <Ionicons name="copy-outline" size={16} color={colors.secondary} />
                <Text style={styles.copyButtonSecondaryText}>Copier l'ID</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <Ionicons name="information-circle-outline" size={21} color={colors.primary} />
          </View>

          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>Comment ça fonctionne ?</Text>
            <Text style={styles.infoText}>
              1. Affichez ce QR Code à l'accueil ou partagez le lien.
              {'\n'}
              2. Le client le scanne ou ouvre le lien sur son téléphone.
              {'\n'}
              3. Il s'inscrit automatiquement dans votre salle.
            </Text>
          </View>
        </View>

        <View style={styles.scanHint}>
          <Ionicons name="phone-portrait-outline" size={19} color={colors.primary} />
          <Text style={styles.scanHintText}>
            Gardez ce code visible à l'accueil de votre salle
          </Text>
        </View>

        <Text style={styles.footer}>GYM ACCÈS • ESPACE MANAGER</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  contentContainer: { paddingHorizontal: 20, paddingTop: Platform.OS === 'ios' ? 58 : 30, paddingBottom: 35 },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  headerTextContainer: { flex: 1, paddingRight: 15 },
  headerLabel: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 6 },
  title: { color: colors.secondary, fontSize: 27, fontWeight: '900', letterSpacing: 0.2 },
  subtitle: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 7 },
  headerIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  separator: { height: 1, backgroundColor: colors.border, marginTop: 18, marginBottom: 25, overflow: 'hidden' },
  separatorActive: { width: 60, height: 2, backgroundColor: colors.primary },
  qrSection: { alignItems: 'center' },
  qrCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
  },
  qrHeader: { width: '100%', flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  qrHeaderIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(212, 255, 0, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(212, 255, 0, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  qrHeaderText: { flex: 1 },
  qrTitle: { color: colors.secondary, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  qrSubtitle: { color: colors.textSecondary, fontSize: 10, marginTop: 3 },
  qrWrapper: { backgroundColor: colors.text, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border },
  qrInner: { backgroundColor: colors.text, padding: 2 },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(212, 255, 0, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(212, 255, 0, 0.2)',
  },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary, marginRight: 7 },
  statusText: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  codeIdText: { color: colors.textSecondary, fontSize: 11, marginTop: 10, textAlign: 'center' },
  copyButtonsRow: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 16 },
  copyButtonPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  copyButtonPrimaryText: { color: '#090A0F', fontWeight: '900', fontSize: 12 },
  copyButtonSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 240, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.25)',
    paddingVertical: 12,
    borderRadius: 12,
  },
  copyButtonSecondaryText: { color: colors.secondary, fontWeight: '800', fontSize: 12 },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 15,
    marginTop: 18,
  },
  infoIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(212, 255, 0, 0.09)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  infoContent: { flex: 1 },
  infoTitle: { color: colors.secondary, fontSize: 13, fontWeight: '900', marginBottom: 6 },
  infoText: { color: colors.textSecondary, fontSize: 11, lineHeight: 18 },
  scanHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 13,
    backgroundColor: 'rgba(212, 255, 0, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(212, 255, 0, 0.14)',
  },
  scanHintText: { flex: 1, color: colors.textSecondary, fontSize: 11, lineHeight: 16, marginLeft: 9, textAlign: 'center' },
  footer: { color: colors.textSecondary, fontSize: 9, fontWeight: '700', letterSpacing: 1.5, textAlign: 'center', marginTop: 24, opacity: 0.6 },
});
