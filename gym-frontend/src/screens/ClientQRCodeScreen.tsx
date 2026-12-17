import React, { useState, useEffect, useContext } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Camera, CameraView } from 'expo-camera';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { AuthContext } from '../context/AuthContext';
import { API_URL } from '../config';
import { ClientTabScreenProps } from '../types/navigation';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { useAlert } from '../components/CustomAlert';

type Props = ClientTabScreenProps<'QRCode'>;

function extractManagerId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsedUrl = new URL(trimmed);
    return (parsedUrl.searchParams.get('managerId') || trimmed).trim();
  } catch {
    const match = trimmed.match(/[?&]managerId=([^&]+)/i);
    if (match) return decodeURIComponent(match[1]).trim();
    return trimmed;
  }
}

export default function ClientQRCodeScreen({ navigation }: Props) {
  const [mode, setMode] = useState<'PASS' | 'SCAN'>('PASS');
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const [showActionModal, setShowActionModal] = useState(false);
  const [scannedManagerQrCodeId, setScannedManagerQrCodeId] = useState<string | null>(null);
  const [manualGymCode, setManualGymCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { authState } = useContext(AuthContext);
  const { showAlert, AlertComponent } = useAlert();

  useEffect(() => {
    if (mode !== 'SCAN') return;
    const getBarCodeScannerPermissions = async () => {
      try {
        const { status } = await Camera.requestCameraPermissionsAsync();
        setHasPermission(status === 'granted');
      } catch {
        setHasPermission(false);
      }
    };
    getBarCodeScannerPermissions();
  }, [mode]);

  const handleAction = async (action: 'CHECKIN' | 'RENEW', managerQrCodeId?: string) => {
    setSubmitting(true);
    try {
      const endpoint = action === 'CHECKIN' ? '/client/checkin' : '/client/renew';
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authState.jwt}`,
        },
        body: JSON.stringify(managerQrCodeId ? { managerQrCodeId } : {}),
      });

      const text = await response.text();
      let message = text;
      try {
        const parsed = text ? JSON.parse(text) : {};
        if (parsed?.message) message = parsed.message;
      } catch {}

      if (response.ok) {
        showAlert({
          type: 'success',
          title: action === 'CHECKIN' ? 'Accès validé 💪' : 'Demande envoyée',
          message: message || (action === 'CHECKIN' ? 'Accès autorisé !' : 'Demande de renouvellement envoyée.'),
          buttons: [{ text: 'OK', onPress: () => setScanned(false) }],
        });
      } else {
        showAlert({
          type: 'error',
          title: 'Action refusée',
          message: message || 'Action impossible pour le moment.',
          buttons: [{ text: 'OK', onPress: () => setScanned(false) }],
        });
      }
    } catch {
      showAlert({
        type: 'error',
        title: 'Erreur réseau',
        message: 'Impossible de joindre le serveur.',
        buttons: [{ text: 'OK', onPress: () => setScanned(false) }],
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openActionForCode = (rawData: string) => {
    const extracted = extractManagerId(rawData);
    if (!extracted) {
      showAlert({
        type: 'warning',
        title: 'Code requis',
        message: 'Veuillez scanner ou saisir un code de salle valide.',
      });
      return;
    }
    setScanned(true);
    setScannedManagerQrCodeId(extracted);
    setShowActionModal(true);
  };

  const handleBarCodeScanned = ({ data }: { type: string; data: string }) => {
    openActionForCode(data);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {AlertComponent}

      <Text style={styles.headerLabel}>ACCÈS SALLE</Text>
      <Text style={styles.title}>Mon Pass & Pointage</Text>

      <View style={styles.modeTabs}>
        <TouchableOpacity
          style={[styles.modeTab, mode === 'PASS' && styles.modeTabActive]}
          onPress={() => setMode('PASS')}
        >
          <Ionicons name="qr-code" size={16} color={mode === 'PASS' ? '#090A0F' : colors.textSecondary} />
          <Text style={[styles.modeTabText, mode === 'PASS' && styles.modeTabTextActive]}>Mon Pass QR</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.modeTab, mode === 'SCAN' && styles.modeTabActive]}
          onPress={() => setMode('SCAN')}
        >
          <Ionicons name="scan" size={16} color={mode === 'SCAN' ? '#090A0F' : colors.textSecondary} />
          <Text style={[styles.modeTabText, mode === 'SCAN' && styles.modeTabTextActive]}>Scanner la salle</Text>
        </TouchableOpacity>
      </View>

      {mode === 'PASS' ? (
        <View style={styles.passCard}>
          <Text style={styles.passTitle}>CARTE D'ACCÈS ADHÉRENT</Text>
          <Text style={styles.passSubtitle}>
            Présentez ce QR Code au gérant à l'accueil pour valider votre entrée.
          </Text>

          <View style={styles.qrWrapper}>
            <QRCode
              value={authState.qrCodeId || 'member-pass'}
              size={210}
              color={colors.background}
              backgroundColor={colors.text}
            />
          </View>

          <Text style={styles.qrIdText} selectable>
            ID : {authState.qrCodeId || 'Non disponible'}
          </Text>

          <Button
            title="DEMANDER UN RENOUVELLEMENT"
            variant="secondary"
            loading={submitting}
            onPress={() => handleAction('RENEW')}
            style={{ width: '100%', marginTop: 18 }}
          />
        </View>
      ) : (
        <View style={styles.scanSection}>
          {hasPermission === true ? (
            <View style={styles.cameraContainer}>
              <CameraView
                onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                style={StyleSheet.absoluteFillObject}
              />
            </View>
          ) : (
            <View style={styles.cameraFallback}>
              <Ionicons name="camera-outline" size={44} color={colors.primary} />
              <Text style={styles.fallbackTitle}>
                {hasPermission === null
                  ? 'Initialisation caméra...'
                  : Platform.OS === 'web'
                    ? 'Scanner caméra indisponible sur navigateur'
                    : 'Accès caméra refusé'}
              </Text>
              <Text style={styles.fallbackText}>
                Saisissez le code QR de votre salle ci-dessous pour pointer ou renouveler.
              </Text>
            </View>
          )}

          {scanned && (
            <Button
              title="SCANNER À NOUVEAU"
              variant="secondary"
              onPress={() => setScanned(false)}
              style={{ marginBottom: 16, width: '100%' }}
            />
          )}

          <View style={styles.manualCard}>
            <Text style={styles.manualLabel}>CODE SALLE MANUEL</Text>
            <Input
              placeholder="Collez l'ID ou le lien QR de la salle..."
              value={manualGymCode}
              onChangeText={setManualGymCode}
              autoCapitalize="none"
            />
            <Button
              title="VALIDER CE CODE SALLE"
              onPress={() => openActionForCode(manualGymCode)}
            />
          </View>
        </View>
      )}

      <Modal visible={showActionModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Action à la salle</Text>
            <Text style={styles.modalSubtitle}>Que souhaitez-vous faire ?</Text>

            <TouchableOpacity
              style={styles.modalBtnPrimary}
              onPress={() => {
                setShowActionModal(false);
                if (scannedManagerQrCodeId) handleAction('CHECKIN', scannedManagerQrCodeId);
              }}
            >
              <Text style={styles.modalBtnPrimaryText}>Pointer ma présence</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalBtnSecondary}
              onPress={() => {
                setShowActionModal(false);
                if (scannedManagerQrCodeId) handleAction('RENEW', scannedManagerQrCodeId);
              }}
            >
              <Text style={styles.modalBtnSecondaryText}>Renouveler l'abonnement</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalBtnCancel}
              onPress={() => {
                setShowActionModal(false);
                setScanned(false);
                setScannedManagerQrCodeId(null);
              }}
            >
              <Text style={styles.modalBtnCancelText}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: colors.background,
    padding: 24,
    paddingTop: Platform.OS === 'ios' ? 56 : 28,
  },
  headerLabel: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.5, marginBottom: 4 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', marginBottom: 18 },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 22,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
  },
  modeTabActive: { backgroundColor: colors.primary },
  modeTabText: { color: colors.textSecondary, fontWeight: '800', fontSize: 13 },
  modeTabTextActive: { color: '#090A0F' },
  passCard: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  passTitle: { color: colors.primary, fontSize: 12, fontWeight: '900', letterSpacing: 1.2, marginBottom: 6 },
  passSubtitle: { color: colors.textSecondary, fontSize: 13, textAlign: 'center', lineHeight: 19, marginBottom: 20 },
  qrWrapper: {
    backgroundColor: colors.text,
    padding: 16,
    borderRadius: 20,
    marginBottom: 14,
  },
  qrIdText: { color: colors.textSecondary, fontSize: 11, textAlign: 'center' },
  scanSection: { alignItems: 'center', width: '100%' },
  cameraContainer: {
    width: '100%',
    maxWidth: 300,
    height: 280,
    overflow: 'hidden',
    borderRadius: 24,
    marginBottom: 18,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  cameraFallback: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 18,
  },
  fallbackTitle: { color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 10, marginBottom: 6, textAlign: 'center' },
  fallbackText: { color: colors.textSecondary, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  manualCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  manualLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 10 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(9, 10, 15, 0.85)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContent: { backgroundColor: colors.surface, width: '100%', maxWidth: 400, borderRadius: 24, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  modalTitle: { fontSize: 22, fontWeight: '900', color: colors.primary, marginBottom: 8 },
  modalSubtitle: { fontSize: 15, color: colors.textSecondary, marginBottom: 24 },
  modalBtnPrimary: { backgroundColor: colors.primary, width: '100%', paddingVertical: 15, borderRadius: 14, alignItems: 'center', marginBottom: 12 },
  modalBtnPrimaryText: { color: colors.background, fontSize: 15, fontWeight: '900' },
  modalBtnSecondary: { backgroundColor: 'transparent', width: '100%', paddingVertical: 15, borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.secondary, marginBottom: 14 },
  modalBtnSecondaryText: { color: colors.secondary, fontSize: 15, fontWeight: '800' },
  modalBtnCancel: { paddingVertical: 10, width: '100%', alignItems: 'center' },
  modalBtnCancelText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
});
