/** Search the food database, or scan a barcode, and pick a food. Unknown barcodes can be added from the label. */
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Button, Card, Field, H3, Row, T } from '@/components/ui';
import { useData, useQuery } from '@/lib/data';
import { C } from '@/lib/theme';

export type Food = { id: number; name: string; category: string; kj: number; protein: number; fat: number; carbs: number; serving_g: number; serving_label: string; source: string; barcode: string | null };

export const energy = (kj: number, unit?: string) => (unit === 'kcal' ? `${Math.round(kj / 4.184).toLocaleString('en-AU')} kcal` : `${Math.round(kj).toLocaleString('en-AU')} kJ`);

export function FoodPicker({ onPick }: { onPick: (f: Food) => void }) {
  const { api, me, act } = useData();
  const [q, setQ] = useState('');
  const list = useQuery(a => a.foods(q), [q]);
  const [scan, setScan] = useState(false);
  const [code, setCode] = useState('');
  const [missing, setMissing] = useState<string | null>(null);
  const [nf, setNf] = useState({ name: '', kj: '', protein: '', fat: '', carbs: '', serving_g: '' });
  const [perm, askPerm] = useCameraPermissions();
  const canScan = me?.modules.barcode;

  const lookup = async (c: string) => {
    setScan(false);
    try {
      const r = await api.barcode(c);
      if (r.found) onPick(r.food);
      else { setMissing(r.code); setNf({ name: '', kj: '', protein: '', fat: '', carbs: '', serving_g: '' }); }
    } catch (e) { setMissing(null); act(Promise.reject(e)); }
  };

  return (
    <View style={{ gap: 10 }}>
      <Field label="Search foods" value={q} onChangeText={setQ} placeholder="e.g. oats, chicken, banana" autoCorrect={false} />
      {canScan && (
        <Card>
          <H3>Barcode</H3>
          {scan && Platform.OS !== 'web' ? (
            perm?.granted ? (
              <View style={{ height: 240, borderRadius: 12, overflow: 'hidden' }}>
                <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }} onBarcodeScanned={r => lookup(r.data)} />
              </View>
            ) : (
              <Button label="Allow camera" onPress={askPerm} />
            )
          ) : null}
          <Row>
            {Platform.OS !== 'web' && <Button small kind={scan ? 'ghost' : 'primary'} label={scan ? 'Stop scanning' : 'Scan a barcode'} onPress={() => setScan(!scan)} />}
          </Row>
          <Row style={{ alignItems: 'flex-end' }}>
            <Field label="Or type the number" value={code} onChangeText={setCode} keyboardType="number-pad" placeholder="9300633603214" />
            <Button small kind="ghost" label="Look up" onPress={() => lookup(code)} disabled={code.length < 8} />
          </Row>
          {missing && (
            <View style={{ gap: 8 }}>
              <T small>{missing} is not in the database yet. Add it from the label (values per 100 g):</T>
              <Field label="Product name" value={nf.name} onChangeText={v => setNf({ ...nf, name: v })} />
              <Row><Field label="kJ" value={nf.kj} onChangeText={v => setNf({ ...nf, kj: v })} keyboardType="decimal-pad" /><Field label="Protein g" value={nf.protein} onChangeText={v => setNf({ ...nf, protein: v })} keyboardType="decimal-pad" /></Row>
              <Row><Field label="Fat g" value={nf.fat} onChangeText={v => setNf({ ...nf, fat: v })} keyboardType="decimal-pad" /><Field label="Carbs g" value={nf.carbs} onChangeText={v => setNf({ ...nf, carbs: v })} keyboardType="decimal-pad" /></Row>
              <Field label="Serving size g" value={nf.serving_g} onChangeText={v => setNf({ ...nf, serving_g: v })} keyboardType="decimal-pad" />
              <Button label="Add food" onPress={async () => { const f = await act(api.addFood({ ...nf, barcode: missing }), 'Food added'); if (f) { setMissing(null); onPick(f as Food); } }} />
            </View>
          )}
        </Card>
      )}
      {(list.data ?? []).map((f: Food) => (
        <Pressable key={f.id} onPress={() => onPick(f)} accessibilityRole="button" style={({ pressed }) => [{ padding: 12, borderRadius: 10, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.soft : C.card }]}>
          <T bold>{f.name}</T>
          <T small mut>{f.category} · {energy(f.kj, me?.energy_unit)} per 100 g · P {f.protein} F {f.fat} C {f.carbs}</T>
        </Pressable>
      ))}
      {list.data && !list.data.length ? <T small mut>No foods match. Try another word.</T> : null}
    </View>
  );
}
