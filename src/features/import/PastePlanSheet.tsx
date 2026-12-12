import { randomUUID } from 'expo-crypto';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { recordedBookingCost } from '@/features/bookings/booking-costs';
import type { TripDay } from '@/services/days';
import { extractPlanAssignments, transcribePlanScreenshot, type PastedPlanEntry, type PastedPlanLine } from '@/services/plan-import';
import { fonts, palette, radii, spacing } from '@/theme/tokens';
import { pastedSourceLines, previewAssignedPlan, previewPastedPlan } from './pasted-plan';

type Props = {
  tripId: string;
  days: TripDay[];
  onClose: () => void;
  onConfirm: (entries: PastedPlanEntry[]) => Promise<void>;
};

type SelectedScreenshot = { uri: string; name: string; base64: string };
const MAX_ENCODED_IMAGE_LENGTH = 4 * Math.ceil((4 * 1024 * 1024) / 3);

function releaseScreenshot(uri?: string) {
  if (Platform.OS === 'web' && uri?.startsWith('blob:')) URL.revokeObjectURL(uri);
}

export function PastePlanSheet({ tripId, days, onClose, onConfirm }: Props) {
  const [source, setSource] = useState('');
  const [screenshot, setScreenshot] = useState<SelectedScreenshot | null>(null);
  const [preview, setPreview] = useState<PastedPlanEntry[] | null>(null);
  const [confirmationStarted, setConfirmationStarted] = useState(false);
  const [pending, setPending] = useState<'reading' | 'analyzing' | 'saving' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [readStatus, setReadStatus] = useState('');
  const close = () => { if (!pending) onClose(); };

  const screenshotUri = screenshot?.uri;
  useEffect(() => () => releaseScreenshot(screenshotUri), [screenshotUri]);

  const chooseScreenshot = async () => {
    setError(null);
    try {
      const result = await launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.9 });
      if (result.canceled) return;
      const asset = result.assets[0];
      const base64 = asset?.base64;
      if (!base64 || base64.length > MAX_ENCODED_IMAGE_LENGTH || !(base64.startsWith('iVBORw0KGgo') || base64.startsWith('/9j/'))) {
        releaseScreenshot(asset?.uri);
        setError('Choose a PNG or JPEG screenshot up to 4 MiB.');
        return;
      }
      setScreenshot({ uri: asset.uri, name: asset.fileName || 'Screenshot selected', base64 });
      setReadStatus('');
    } catch {
      setError('Could not open the screenshot. Try choosing it again.');
    }
  };

  const readScreenshot = async () => {
    if (!screenshot || pending) return;
    setPending('reading');
    setError(null);
    try {
      const text = await transcribePlanScreenshot(tripId, screenshot.base64);
      setSource((existing) => existing.trim() ? `${existing}\n\n${text}` : text);
      setScreenshot(null);
      setReadStatus('Screenshot text added. Review it before previewing.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not read this screenshot. Try again.');
    } finally {
      setPending(null);
    }
  };

  const showPreview = (entries: PastedPlanLine[]) => {
    try {
      setPreview(entries.map((line) => ({ ...line, id: randomUUID() })));
      setConfirmationStarted(false);
      setError(null);
    } catch {
      setError('Could not prepare the preview. Try again.');
    }
  };

  const prepare = () => {
    const entries = previewPastedPlan(source, days);
    if (!entries.length) return setError('Paste some itinerary text to start.');
    showPreview(entries);
  };

  const prepareWithAi = async () => {
    if (pending) return;
    const lines = pastedSourceLines(source);
    if (!lines.length) return setError('Paste some itinerary text to start.');
    setPending('analyzing');
    setError(null);
    try {
      const assignments = await extractPlanAssignments(tripId, lines);
      showPreview(previewAssignedPlan(lines, days, assignments));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'AI preview is unavailable. You can still use Preview with date headings.');
    } finally {
      setPending(null);
    }
  };

  const confirm = async () => {
    if (!preview || pending) return;
    setConfirmationStarted(true);
    setPending('saving');
    setError(null);
    try {
      await onConfirm(preview);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not confirm the import. Your preview is still here. Try again.');
    } finally {
      setPending(null);
    }
  };

  const toggleTicket = (id: string) => {
    setPreview((entries) => entries?.map((entry) =>
      entry.id === id ? { ...entry, saveTicket: !entry.saveTicket } : entry
    ) ?? null);
  };

  const ideasCount = preview?.filter((entry) => !entry.day).length ?? 0;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text accessibilityRole="header" style={styles.title}>{preview ? 'Preview import' : 'Import plan'}</Text>
            {preview ? (
              <View testID="plan-import-preview" style={styles.preview}>
                <Text style={styles.hint}>Review where each entry will go. Confirm to add them to this trip.</Text>
                {preview.some((entry) => entry.ticket) && <Text style={styles.hint}>Select each ticket you want to save as booked on the date shown. Unchecked tickets are saved as activities.</Text>}
                {ideasCount > 0 && <Text style={styles.hint}>{ideasCount} {ideasCount === 1 ? 'note goes' : 'notes go'} to Ideas.</Text>}
                {preview.map((entry) => (
                  <View key={entry.id} style={styles.row}>
                    <Text style={styles.destination}>{entry.day?.date ?? 'Ideas'}</Text>
                    <Text style={styles.entry}>{entry.ticket?.title ?? entry.title}</Text>
                    {entry.ticket && <View style={styles.ticket}>
                      <Text style={styles.hint}>{entry.title}</Text>
                      <Text style={styles.entry}>Confirmation code · {entry.ticket.confirmation}</Text>
                      {entry.ticket.cost_amount !== null && <Text style={styles.entry}>Booking cost · {recordedBookingCost(entry.ticket)}</Text>}
                      <Pressable accessibilityRole="checkbox" accessibilityLabel={`Save ticket for ${entry.ticket.title} as booked`}
                        aria-checked={!!entry.saveTicket} aria-disabled={confirmationStarted}
                        disabled={confirmationStarted} onPress={() => toggleTicket(entry.id)} style={styles.checkbox}>
                        <Text accessible={false} style={styles.checkMark}>{entry.saveTicket ? '✓' : ''}</Text>
                        <Text style={styles.link}>Save ticket as booked</Text>
                      </Pressable>
                    </View>}
                  </View>
                ))}
              </View>
            ) : (
              <>
                <Text style={styles.hint}>Use YYYY-MM-DD headings for dates in this trip. Unplaced lines go to Ideas.</Text>
                <TextInput accessibilityLabel="Itinerary text" placeholder="Paste your itinerary" placeholderTextColor={palette.muted}
                  multiline value={source} onChangeText={setSource} editable={!pending} style={styles.input} />
                <View style={styles.screenshotPicker}>
                  {screenshot && <View style={styles.selectedScreenshot}>
                    <Image accessible accessibilityLabel="Selected screenshot" source={{ uri: screenshot.uri }} style={styles.thumbnail} />
                    <Text numberOfLines={2} style={[styles.entry, styles.filename]}>{screenshot.name}</Text>
                  </View>}
                  <View style={styles.screenshotActions}>
                    <Pressable accessibilityRole="button" disabled={!!pending} onPress={chooseScreenshot} style={styles.tap}>
                      <Text style={styles.link}>{screenshot ? 'Change screenshot' : 'Choose screenshot'}</Text>
                    </Pressable>
                    {screenshot && <>
                      <Pressable accessibilityRole="button" disabled={!!pending} onPress={() => { setScreenshot(null); setError(null); }} style={styles.tap}>
                        <Text style={styles.link}>Remove screenshot</Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" disabled={!!pending} onPress={readScreenshot} style={[styles.tap, styles.primary, !!pending && styles.pending]}>
                        <Text style={styles.primaryText}>{pending === 'reading' ? 'Reading…' : 'Read screenshot'}</Text>
                      </Pressable>
                    </>}
                  </View>
                  {screenshot && <Text style={styles.hint}>Read screenshot sends the selected image to Anthropic and adds the recognized text to this draft.</Text>}
                  {!!readStatus && <Text role="status" accessibilityLiveRegion="polite" style={styles.hint}>{readStatus}</Text>}
                </View>
                <Text style={styles.hint}>Preview with AI sends this draft to Anthropic to suggest trip days and ticket details.</Text>
              </>
            )}
            {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" disabled={!!pending} onPress={close} style={styles.tap}><Text style={styles.link}>Cancel</Text></Pressable>
              {preview && <Pressable accessibilityRole="button" disabled={!!pending} style={styles.tap}
                onPress={() => { setPreview(null); setError(null); }}><Text style={styles.link}>Back to text</Text></Pressable>}
              {!preview && <Pressable accessibilityRole="button" disabled={!!pending} style={styles.tap} onPress={prepare}>
                <Text style={styles.link}>Preview</Text>
              </Pressable>}
              <Pressable accessibilityRole="button" disabled={!!pending} onPress={preview ? confirm : prepareWithAi}
                style={[styles.tap, styles.primary, !!pending && styles.pending]}>
                <Text style={styles.primaryText}>{pending === 'analyzing' ? 'Analyzing…' : pending === 'saving' ? 'Importing…' : preview ? 'Confirm import' : 'Preview with AI'}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(12,17,32,0.45)', padding: spacing.lg },
  sheet: { maxHeight: '90%', width: '100%', maxWidth: 560, backgroundColor: palette.cloud, borderRadius: radii.cover, overflow: 'hidden' },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { color: palette.ink, fontFamily: fonts.display, fontSize: 25 },
  hint: { color: palette.muted, fontSize: 14, lineHeight: 20 },
  input: { minHeight: 180, color: palette.ink, fontSize: 15, textAlignVertical: 'top', padding: spacing.md, borderRadius: radii.row, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.card },
  screenshotPicker: { gap: spacing.xs },
  selectedScreenshot: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  thumbnail: { width: 56, height: 56, resizeMode: 'contain', borderRadius: radii.row, backgroundColor: palette.card },
  filename: { flex: 1 },
  screenshotActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  preview: { gap: spacing.sm },
  row: { gap: spacing.xs, backgroundColor: palette.card, borderColor: palette.line, borderWidth: 1, borderRadius: radii.row, padding: spacing.md },
  destination: { color: palette.muted, fontFamily: fonts.mono, fontSize: 12 },
  entry: { color: palette.ink, fontSize: 15 },
  ticket: { gap: spacing.xs },
  checkbox: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  checkMark: { width: 20, height: 20, textAlign: 'center', borderWidth: 1, borderColor: palette.muted, borderRadius: 4, color: palette.ink },
  error: { color: '#AD3420', fontSize: 14 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm },
  tap: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.md },
  link: { color: palette.ink, fontWeight: '600' },
  primary: { backgroundColor: palette.ink, borderRadius: radii.pill },
  primaryText: { color: palette.card, fontWeight: '600' },
  pending: { opacity: 0.5 },
});
