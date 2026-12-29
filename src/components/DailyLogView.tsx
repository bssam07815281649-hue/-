import React, { useState } from 'react';
import { Batch, DailyRecord } from '../types/poultry';
import { exportDailyRecordsCSV } from '../lib/storage';
import { EditTreatmentModal } from './EditTreatmentModal';
import { NumberInput } from './NumberInput';
import {
  Calendar,
  Save,
  Download,
  AlertTriangle,
  History,
  Search,
  Filter,
  CheckCircle2,
  PlusCircle,
  FileSpreadsheet,
  Edit3,
  Pill,
  Clock,
} from 'lucide-react';

interface DailyLogViewProps {
  batch: Batch;
  records: DailyRecord[];
  onSaveRecord: (record: DailyRecord) => void;
  onUpdateArrivalDateTime?: (startDate: string, startTime: string) => void;
}

export const DailyLogView: React.FC<DailyLogViewProps> = ({
  batch,
  records,
  onSaveRecord,
  onUpdateArrivalDateTime,
}) => {
  const lastRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const nextAge = lastRecord ? lastRecord.ageDays + 1 : (batch.arrivalAgeDays || 1);
  const nextStartBirds = lastRecord ? lastRecord.endBirdsCount : batch.initialChicksCount;
  const defaultWeight = lastRecord ? lastRecord.averageWeightGrams : (batch.initialWeightGrams || 42);

  // Form State
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [date, setDate] = useState<string>(
    nextAge === 1 ? batch.startDate : new Date().toISOString().split('T')[0]
  );
  const [arrivalTime, setArrivalTime] = useState<string>(batch.startTime || '08:00');
  const [ageDays, setAgeDays] = useState<number>(nextAge);
  const [startBirds, setStartBirds] = useState<number>(nextStartBirds);
  const [mortality, setMortality] = useState<number>(0);
  const [culls, setCulls] = useState<number>(0);
  const [feedKg, setFeedKg] = useState<number>(0);
  const [waterLiters, setWaterLiters] = useState<number>(0);
  const [avgWeightGrams, setAvgWeightGrams] = useState<number>(defaultWeight);
  const [tempMin, setTempMin] = useState<number>(nextAge <= 3 ? 31 : 23);
  const [tempMax, setTempMax] = useState<number>(nextAge <= 3 ? 33 : 24);
  const [humidity, setHumidity] = useState<number>(60);
  const [ventilation, setVentilation] = useState<string>('انتقالي');
  const [lightingHours, setLightingHours] = useState<number>(nextAge <= 3 ? 24 : 20);
  const [litterCondition, setLitterCondition] = useState<'dry' | 'moderate' | 'caked' | 'wet'>('dry');
  const [symptoms, setSymptoms] = useState<string>('');
  const [meds, setMeds] = useState<string>('');
  const [vaccines, setVaccines] = useState<string>('');
  const [supplements, setSupplements] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isSavedNotice, setIsSavedNotice] = useState<boolean>(false);
  const [medModalRecord, setMedModalRecord] = useState<DailyRecord | null>(null);

  // Auto-calculated end birds
  const calculatedEndBirds = Math.max(0, startBirds - mortality - culls);

  // Auto calculations
  const dailyMortRate = startBirds > 0 ? (mortality / startBirds) * 100 : 0;
  const feedPerBird = calculatedEndBirds > 0 ? (feedKg * 1000) / calculatedEndBirds : 0;
  const waterPerBird = calculatedEndBirds > 0 ? (waterLiters * 1000) / calculatedEndBirds : 0;
  const waterToFeed = feedKg > 0 ? waterLiters / feedKg : 0;

  // Previous cumulative mortality
  const prevCumulative = lastRecord ? lastRecord.calculated.cumulativeMortality : 0;
  const cumulativeMortality = selectedRecordId
    ? records.find((r) => r.id === selectedRecordId)?.calculated.cumulativeMortality || (mortality + culls)
    : prevCumulative + mortality + culls;
  const cumulativeMortalityRate = (cumulativeMortality / batch.initialChicksCount) * 100;

  const handleEditRecord = (r: DailyRecord) => {
    setSelectedRecordId(r.id);
    setDate(r.date);
    setAgeDays(r.ageDays);
    if (r.ageDays === 1) {
      setArrivalTime(batch.startTime || '08:00');
    }
    setStartBirds(r.startBirdsCount);
    setMortality(r.mortalityCount);
    setCulls(r.cullsCount);
    setFeedKg(r.feedIntakeKg);
    setWaterLiters(r.waterIntakeLiters);
    setAvgWeightGrams(r.averageWeightGrams);
    setTempMin(r.temperatureMin);
    setTempMax(r.temperatureMax);
    setHumidity(r.humidityPercent);
    setVentilation(r.ventilationLevel);
    setLightingHours(r.lightingHours);
    setLitterCondition(r.litterCondition);
    setSymptoms(r.symptoms);
    setMeds(r.medicationsGiven);
    setVaccines(r.vaccinesGiven);
    setSupplements(r.supplementsGiven);
    setNotes(r.notes);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetToNew = () => {
    setSelectedRecordId(null);
    setDate(nextAge === 1 ? batch.startDate : new Date().toISOString().split('T')[0]);
    setArrivalTime(batch.startTime || '08:00');
    setAgeDays(nextAge);
    setStartBirds(nextStartBirds);
    setMortality(0);
    setCulls(0);
    setFeedKg(0);
    setWaterLiters(0);
    setAvgWeightGrams(defaultWeight);
    setSymptoms('');
    setMeds('');
    setVaccines('');
    setSupplements('');
    setNotes('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const existingForThisAge = records.find((r) => r.ageDays === ageDays);
    const preservedStartBirds = selectedRecordId
      ? startBirds
      : (existingForThisAge?.startBirdsCount ?? nextStartBirds);
    const preservedCulls = selectedRecordId ? culls : (existingForThisAge?.cullsCount ?? 0);
    const preservedFeedKg = selectedRecordId ? feedKg : (existingForThisAge?.feedIntakeKg ?? 0);
    const preservedWaterLiters = selectedRecordId
      ? waterLiters
      : (existingForThisAge?.waterIntakeLiters ?? 0);
    const preservedSymptoms = selectedRecordId ? symptoms : (existingForThisAge?.symptoms ?? '');
    const preservedMeds = selectedRecordId ? meds : (existingForThisAge?.medicationsGiven ?? '');
    const preservedVaccines = selectedRecordId ? vaccines : (existingForThisAge?.vaccinesGiven ?? '');
    const preservedSupplements = selectedRecordId
      ? supplements
      : (existingForThisAge?.supplementsGiven ?? '');

    const computedEndBirds = Math.max(0, preservedStartBirds - mortality - preservedCulls);
    const computedDailyMortRate = preservedStartBirds > 0 ? (mortality / preservedStartBirds) * 100 : 0;
    const computedFeedPerBird = computedEndBirds > 0 ? (preservedFeedKg * 1000) / computedEndBirds : 0;
    const computedWaterPerBird = computedEndBirds > 0 ? (preservedWaterLiters * 1000) / computedEndBirds : 0;
    const computedWaterToFeed = preservedFeedKg > 0 ? preservedWaterLiters / preservedFeedKg : 0;

    const newRecord: DailyRecord = {
      id: selectedRecordId || (existingForThisAge ? existingForThisAge.id : `REC-${batch.id}-${ageDays}`),
      batchId: batch.id,
      date,
      ageDays,
      startBirdsCount: preservedStartBirds,
      mortalityCount: mortality,
      cullsCount: preservedCulls,
      endBirdsCount: computedEndBirds,
      feedIntakeKg: preservedFeedKg,
      waterIntakeLiters: preservedWaterLiters,
      averageWeightGrams: avgWeightGrams,
      temperatureMin: tempMin,
      temperatureMax: tempMax,
      humidityPercent: humidity,
      ventilationLevel: ventilation,
      lightingHours,
      symptoms: preservedSymptoms,
      medicationsGiven: preservedMeds,
      vaccinesGiven: preservedVaccines,
      supplementsGiven: preservedSupplements,
      litterCondition,
      notes,
      hasIssue: Boolean(preservedSymptoms || mortality > 5),
      calculated: {
        dailyMortalityRate: computedDailyMortRate,
        cumulativeMortality,
        cumulativeMortalityRate,
        feedPerBirdGrams: computedFeedPerBird,
        waterPerBirdMl: computedWaterPerBird,
        waterToFeedRatio: computedWaterToFeed,
        adgGrams: ageDays > 1 ? Math.round((avgWeightGrams - (batch.initialWeightGrams || 42)) / (ageDays - 1)) : 0,
        fcrEstimated: computedEndBirds > 0 && avgWeightGrams > 0 && preservedFeedKg > 0
          ? Number((preservedFeedKg / ((computedEndBirds * avgWeightGrams) / 1000)).toFixed(2))
          : 0,
      },
    };

    onSaveRecord(newRecord);
    if (ageDays === 1 && onUpdateArrivalDateTime) {
      onUpdateArrivalDateTime(date, arrivalTime || '00:00');
    }
    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 3000);
    handleResetToNew();
  };

  const handleDownloadCSV = () => {
    const csvContent = exportDailyRecordsCSV(batch.id);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `السجل_اليومي_${batch.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredRecords = records.filter(
    (r) =>
      r.date.includes(searchTerm) ||
      r.ageDays.toString().includes(searchTerm) ||
      r.symptoms.includes(searchTerm) ||
      r.medicationsGiven.includes(searchTerm)
  );

  return (
    <div className="space-y-8 pb-16">
      {/* Header and Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <span>📅 السجل اليومي للوجبة</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
              {batch.id}
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            توثيق دقيق وشامل لجميع العمليات الحقلية والبيئية مع حسابات آلية لمعدل الهلاك واستهلاك الطير.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedRecordId && (
            <button
              onClick={handleResetToNew}
              className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-semibold"
            >
              إلغاء التعديل والتسجيل كجديد
            </button>
          )}
          <button
            onClick={handleDownloadCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-400 rounded-lg text-xs font-bold transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تصدير Excel (CSV)</span>
          </button>
        </div>
      </div>

      {/* Save Success Notice */}
      {isSavedNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-xs font-bold flex items-center gap-2 shadow-lg animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>تم حفظ بيانات السجل اليومي وتحديث الحسابات التراكمية بنجاح!</span>
        </div>
      )}

      {/* Daily Input Form */}
      <form onSubmit={handleSave} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-emerald-400 font-bold text-sm">
              {selectedRecordId ? '✏️ تعديل سجل يوم سابق' : '➕ إضافة سجل يوم جديد'}
            </span>
            {selectedRecordId && (
              <span className="text-[11px] px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                سيتم توثيق هذا التعديل في سجل المراجعة (Audit Log)
              </span>
            )}
          </div>
          <span className="text-xs text-slate-400">الحقول المحسوبة تُحدث تلقائياً</span>
        </div>

        {/* Section 1: Essential Daily Data */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <span>📅 البيانات الأساسية لليوم</span>
          </h4>
          <div className={`grid grid-cols-2 sm:grid-cols-4 ${ageDays === 1 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3`}>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">
                {ageDays === 1 ? 'تاريخ الاستلام (أول يوم)' : 'التاريخ'}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            {ageDays === 1 && (
              <div>
                <label className="text-[11px] text-emerald-400 font-bold block mb-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>وقت الاستلام (الساعة)</span>
                </label>
                <input
                  type="time"
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  className="w-full bg-slate-950 border border-emerald-600/70 rounded-lg px-2.5 py-2 text-xs text-white font-mono focus:border-emerald-400 focus:outline-none"
                />
              </div>
            )}
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">عمر القطيع (بالأيام)</label>
              <NumberInput
                min="1"
                max="60"
                value={ageDays}
                onChange={(e) => setAgeDays(parseInt(e.target.value) || 1)}
                required
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] text-red-400 font-bold block mb-1">هلاكات اليوم ☠️</label>
              <NumberInput
                min="0"
                value={mortality}
                onChange={(e) => setMortality(parseInt(e.target.value) || 0)}
                required
                className="w-full bg-slate-950 border border-red-800/80 rounded-lg px-2.5 py-2 text-xs text-red-300 font-mono font-bold focus:border-red-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">متوسط الوزن (غرام)</label>
              <NumberInput
                min="30"
                step="1"
                value={avgWeightGrams}
                onChange={(e) => setAvgWeightGrams(parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Environment & Litter */}
        <div className="space-y-3 pt-3 border-t border-slate-800/80">
          <h4 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <span>🌡️ البيئة والفرشة</span>
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">الحرارة الصغرى (°م)</label>
              <NumberInput
                step="0.5"
                value={tempMin}
                onChange={(e) => setTempMin(parseFloat(e.target.value) || 20)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">الحرارة العظمى (°م)</label>
              <NumberInput
                step="0.5"
                value={tempMax}
                onChange={(e) => setTempMax(parseFloat(e.target.value) || 24)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">الرطوبة النسبية %</label>
              <NumberInput
                min="20"
                max="100"
                value={humidity}
                onChange={(e) => setHumidity(parseInt(e.target.value) || 60)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">حالة الفرشة</label>
              <select
                value={litterCondition}
                onChange={(e) => setLitterCondition(e.target.value as any)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="dry">جافة ومثالية</option>
                <option value="moderate">متوسطة مقبولة</option>
                <option value="caked">تكتل سطحي</option>
                <option value="wet">رطبة تحتاج تقليب</option>
              </select>
            </div>
          </div>
        </div>

        {/* Notes */}
        <div className="pt-3 border-t border-slate-800/80">
          <label className="text-[11px] text-slate-400 block mb-1">ملاحظات عامة (اختياري)</label>
          <input
            type="text"
            placeholder="أي ملاحظة مختصرة لهذا اليوم..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {/* Submit Button */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-emerald-900/30 transition active:scale-95"
          >
            <Save className="w-4 h-4" />
            <span>{selectedRecordId ? 'حفظ التعديل في السجل' : 'حفظ سجل اليوم في الذاكرة الدائمة'}</span>
          </button>
        </div>
      </form>

      {/* History Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-slate-400" />
            <h3 className="font-bold text-base text-white">سجلات الأيام السابقة للوجبة</h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
              {records.length} يوم موثق
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="بحث بالعمر أو العرض أو العلاج..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">العمر</th>
                <th className="py-2.5 px-3">التاريخ</th>
                <th className="py-2.5 px-3">العدد النهائي</th>
                <th className="py-2.5 px-3">الهلاك</th>
                <th className="py-2.5 px-3">العلف كغم</th>
                <th className="py-2.5 px-3">الماء لتر</th>
                <th className="py-2.5 px-3">نسبة ماء:علف</th>
                <th className="py-2.5 px-3">الوزن غ</th>
                <th className="py-2.5 px-3">الحرارة</th>
                <th className="py-2.5 px-3">العلاج / الأعراض</th>
                <th className="py-2.5 px-3 text-center">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-500">
                    لا توجد سجلات مطابقة للبحث
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-2.5 px-3 font-bold text-white font-mono">يوم {r.ageDays}</td>
                    <td className="py-2.5 px-3 text-slate-300 font-mono">
                      <div>{r.date}</div>
                      {r.ageDays === 1 && batch.startTime && (
                        <div className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          <span>استلام: {batch.startTime}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-200">{r.endBirdsCount.toLocaleString()}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-red-400">
                      {r.mortalityCount}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-300">{r.feedIntakeKg}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-300">{r.waterIntakeLiters}</td>
                    <td className="py-2.5 px-3 font-mono">
                      <span className={r.calculated.waterToFeedRatio > 2.1 ? 'text-amber-400 font-bold' : 'text-slate-300'}>
                        {r.calculated.waterToFeedRatio.toFixed(2)}:1
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-emerald-400">{r.averageWeightGrams} غ</td>
                    <td className="py-2.5 px-3 text-slate-300 font-mono">{r.temperatureMin}° - {r.temperatureMax}°م</td>
                    <td className="py-2.5 px-3 max-w-xs">
                      {r.medicationsGiven ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-300 font-medium text-[11px] flex items-center gap-1">
                            <Pill className="w-3 h-3 text-amber-400" />
                            <span className="truncate max-w-[130px]" title={r.medicationsGiven}>{r.medicationsGiven}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setMedModalRecord(r)}
                            className="p-1 rounded bg-slate-800 hover:bg-amber-950/60 text-slate-400 hover:text-amber-300 transition"
                            title="تعديل أو مسح العلاج لهذا اليوم"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-slate-500 text-xs">
                          <span>{r.symptoms || '—'}</span>
                          <button
                            type="button"
                            onClick={() => setMedModalRecord(r)}
                            className="p-1 rounded hover:bg-slate-800 text-slate-500 hover:text-amber-400 transition"
                            title="إضافة أو تعديل علاج لهذا اليوم"
                          >
                            <PlusCircle className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => handleEditRecord(r)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-400 font-medium border border-slate-700 transition"
                      >
                        تعديل
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Medication Edit / Delete Modal */}
      {medModalRecord && (
        <EditTreatmentModal
          isOpen={Boolean(medModalRecord)}
          onClose={() => setMedModalRecord(null)}
          dayRecordInfo={{
            ageDays: medModalRecord.ageDays,
            date: medModalRecord.date,
            currentMedications: medModalRecord.medicationsGiven || '',
          }}
          onSaveLog={() => {}}
          onUpdateDayMedication={(ageDays, newMeds) => {
            const target = records.find((rec) => rec.ageDays === ageDays);
            if (target) {
              onSaveRecord({
                ...target,
                medicationsGiven: newMeds,
              });
            }
            setMedModalRecord(null);
          }}
        />
      )}
    </div>
  );
};
