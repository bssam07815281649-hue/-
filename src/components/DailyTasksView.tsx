import React, { useState } from 'react';
import {
  DailyTask,
  Batch,
  DailyRecord
} from '../types/poultry';
import {
  CheckCircle2,
  Plus,
  RefreshCw,
  HelpCircle,
  Trash2,
  Check,
  ListTodo,
  Calendar,
  Layers,
  Sparkles,
  Droplets,
  Wheat,
  Thermometer,
  Stethoscope,
  ShieldCheck,
  FileSpreadsheet
} from 'lucide-react';

interface DailyTasksViewProps {
  batch: Batch;
  tasks: DailyTask[];
  lastRecord?: DailyRecord;
  onToggleTask: (taskId: string) => void;
  onAddTask: (task: DailyTask) => void;
  onDeleteTask?: (taskId: string) => void;
  onRegenerateTasks?: () => void;
  onShowWhyModal: (title: string, reason: string) => void;
}

export const DailyTasksView: React.FC<DailyTasksViewProps> = ({
  batch,
  tasks,
  lastRecord,
  onToggleTask,
  onAddTask,
  onDeleteTask,
  onRegenerateTasks,
  onShowWhyModal,
}) => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState<DailyTask['category']>('health');
  const [newTaskWhy, setNewTaskWhy] = useState('');
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const currentAge = lastRecord ? lastRecord.ageDays : (batch.arrivalAgeDays || 1);
  const completedCount = tasks.filter((t) => t.completed).length;
  const progressPercent = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  // Filter tasks safely
  const filteredTasks = tasks.filter((t) => {
    if (filter === 'pending' && t.completed) return false;
    if (filter === 'completed' && !t.completed) return false;
    if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
    return true;
  });

  const handleToggle = (taskId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    onToggleTask(taskId);
    const target = tasks.find((t) => t.id === taskId);
    if (target) {
      const willBeCompleted = !target.completed;
      setSuccessToast(willBeCompleted ? `✅ تم إنجاز: "${target.title.slice(0, 30)}..."` : `تم إلغاء إنجاز: "${target.title.slice(0, 30)}..."`);
      setTimeout(() => setSuccessToast(null), 3000);
    }
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const task: DailyTask = {
      id: `TASK-${batch.id}-${Date.now()}`,
      batchId: batch.id,
      date: todayStr,
      title: newTaskTitle.trim(),
      category: newTaskCategory,
      completed: false,
      whyExplanation: newTaskWhy.trim() || 'مهمة حقلية دورية مضافة يدوياً بواسطة المربي.',
    };

    onAddTask(task);
    setNewTaskTitle('');
    setNewTaskWhy('');
    setIsAddingTask(false);
    setSuccessToast('✅ تمت إضافة المهمة الجديدة بنجاح!');
    setTimeout(() => setSuccessToast(null), 3000);
  };

  const getCategoryBadge = (category: DailyTask['category']) => {
    switch (category) {
      case 'water':
        return { label: '💧 مياه وشرب', icon: Droplets, color: 'text-cyan-400 bg-cyan-950/60 border-cyan-800' };
      case 'feed':
        return { label: '🌾 علف وتغذية', icon: Wheat, color: 'text-amber-400 bg-amber-950/60 border-amber-800' };
      case 'environment':
        return { label: '🌡️ بيئة وتهوية', icon: Thermometer, color: 'text-rose-400 bg-rose-950/60 border-rose-800' };
      case 'health':
        return { label: '🩺 صحة وأدوية', icon: Stethoscope, color: 'text-emerald-400 bg-emerald-950/60 border-emerald-800' };
      case 'biosecurity':
        return { label: '🛡️ أمان حيوي', icon: ShieldCheck, color: 'text-purple-400 bg-purple-950/60 border-purple-800' };
      case 'records':
      default:
        return { label: '📋 سجلات وأوزان', icon: FileSpreadsheet, color: 'text-blue-400 bg-blue-950/60 border-blue-800' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {successToast && (
        <div className="p-3 rounded-2xl bg-emerald-950/90 border border-emerald-500 text-emerald-200 text-xs sm:text-sm font-bold flex items-center gap-2 animate-fade-in shadow-xl sticky top-2 z-30">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white flex items-center justify-center text-2xl shadow-lg shrink-0">
              📋
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-white">قائمة المهام والواجبات الحقلية اليومية</h2>
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-slate-800 text-emerald-400 border border-slate-700">
                  عمر {currentAge} يوماً
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                قائمة تشغيلية متخصصة ومصممة بدقة لقطيع {batch.name} لضمان انتظام الشرب والعلف وسلامة الفرشة والصحة
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsAddingTask(!isAddingTask)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>{isAddingTask ? 'إلغاء' : 'إضافة مهمة جديدة'}</span>
            </button>

            {onRegenerateTasks && (
              <button
                onClick={onRegenerateTasks}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs sm:text-sm border border-slate-700 flex items-center gap-1.5 transition active:scale-95"
                title="إعادة توليد المهام الافتراضية المناسبة لهذا العمر"
              >
                <RefreshCw className="w-4 h-4 text-cyan-400" />
                <span>إعادة توليد المهام</span>
              </button>
            )}
          </div>
        </div>

        {/* Progress and Summary Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-400">إجمالي مهام اليوم:</span>
            <span className="text-lg font-black font-mono text-white">{tasks.length} مهام</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-400">المهام المنجزة:</span>
            <span className="text-lg font-black font-mono text-emerald-400">{completedCount} منجزة</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-400">نسبة الإنجاز:</span>
            <span className="text-lg font-black font-mono text-cyan-400">{progressPercent}%</span>
          </div>
        </div>

        {/* Progress Bar Visual */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
            <span>مستوى إنجاز المهام:</span>
            <span className="font-mono text-emerald-400 font-bold">{completedCount} / {tasks.length}</span>
          </div>
          <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-800 p-0.5">
            <div
              style={{ width: `${progressPercent}%` }}
              className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 rounded-full transition-all duration-300"
            />
          </div>
        </div>
      </div>

      {/* Add Custom Task Form */}
      {isAddingTask && (
        <form
          onSubmit={handleCreateTask}
          className="bg-slate-900 border-2 border-emerald-500/40 rounded-3xl p-5 shadow-2xl space-y-4 animate-fade-in"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h3 className="font-bold text-sm sm:text-base text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>إضافة مهمة مخصصة لليوم:</span>
            </h3>
            <button
              type="button"
              onClick={() => setIsAddingTask(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              إلغاء ✕
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs text-slate-300 font-medium">عنوان المهمة المطلوب تنفيذها *</label>
              <input
                type="text"
                required
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="مثال: تفريغ خطوط الماء وغسيل المشارب بالكلور الخفيف..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-slate-300 font-medium">فئة وتصنيف المهمة</label>
              <select
                value={newTaskCategory}
                onChange={(e) => setNewTaskCategory(e.target.value as DailyTask['category'])}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="water">💧 مياه وشرب</option>
                <option value="feed">🌾 علف وتغذية</option>
                <option value="environment">🌡️ بيئة وتهوية</option>
                <option value="health">🩺 صحة وأدوية</option>
                <option value="biosecurity">🛡️ أمان حيوي</option>
                <option value="records">📋 سجلات وأوزان</option>
              </select>
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label className="text-xs text-slate-300 font-medium">التفسير العلمي أو سبب المهمة (اختياري لزر 'ليش؟')</label>
              <input
                type="text"
                value={newTaskWhy}
                onChange={(e) => setNewTaskWhy(e.target.value)}
                placeholder="اكتب السبب العلمي أو ملاحظة التذكير..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setIsAddingTask(false)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg transition active:scale-95"
            >
              حفظ المهمة في جدول اليوم
            </button>
          </div>
        </form>
      )}

      {/* Filter and Category Pills */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
        {/* Status Filters */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
              filter === 'all'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-800/80 text-slate-400 hover:text-white'
            }`}
          >
            جميع المهام ({tasks.length})
          </button>
          <button
            onClick={() => setFilter('pending')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
              filter === 'pending'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-slate-800/80 text-slate-400 hover:text-white'
            }`}
          >
            المتبقية ⏳ ({tasks.length - completedCount})
          </button>
          <button
            onClick={() => setFilter('completed')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
              filter === 'completed'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-slate-800/80 text-slate-400 hover:text-white'
            }`}
          >
            المنجزة ✅ ({completedCount})
          </button>
        </div>

        {/* Category Filters */}
        <div className="flex items-center gap-1 overflow-x-auto text-xs py-1">
          {[
            { id: 'all', label: 'الكل' },
            { id: 'water', label: '💧 ماء' },
            { id: 'feed', label: '🌾 علف' },
            { id: 'environment', label: '🌡️ تهوية' },
            { id: 'health', label: '🩺 صحة' },
            { id: 'biosecurity', label: '🛡️ أمان' },
            { id: 'records', label: '📋 سجلات' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-2.5 py-1 rounded-lg font-medium transition shrink-0 ${
                categoryFilter === cat.id
                  ? 'bg-slate-700 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Task Cards Grid */}
      {filteredTasks.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-10 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-emerald-950/60 border border-emerald-800 text-emerald-400 flex items-center justify-center mx-auto text-2xl">
            ✨
          </div>
          <h3 className="font-bold text-base text-white">لا توجد مهام مطابقة للفلتر المحدد</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            جميع المهام في هذا التصنيف مكتملة أو لم تتم إضافتها بعد. يمكنك إضافة مهامك المخصصة في أي وقت.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredTasks.map((task) => {
            const cat = getCategoryBadge(task.category);
            const isDone = Boolean(task.completed);

            return (
              <div
                key={task.id}
                onClick={() => handleToggle(task.id)}
                className={`p-4 rounded-2xl border transition cursor-pointer select-none flex flex-col justify-between gap-3 shadow-sm ${
                  isDone
                    ? 'bg-emerald-950/20 border-emerald-800/40 text-slate-300'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-white hover:shadow-md'
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Big Checkbox Indicator */}
                  <div
                    onClick={(e) => handleToggle(task.id, e)}
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 cursor-pointer transition ${
                      isDone
                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                        : 'bg-slate-950 border-slate-700 text-transparent hover:border-slate-500'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </div>

                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cat.color}`}>
                        {cat.label}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          isDone
                            ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                            : 'bg-amber-950 text-amber-300 border-amber-800'
                        }`}
                      >
                        {isDone ? 'منجزة ومحققة ✅' : 'بانتظار الإنجاز ⏳'}
                      </span>
                    </div>

                    <h4
                      className={`text-sm font-bold leading-relaxed ${
                        isDone ? 'line-through text-slate-400' : 'text-white'
                      }`}
                    >
                      {task.title}
                    </h4>

                    {task.whyExplanation && (
                      <p className="text-[11px] text-slate-400 line-clamp-2">
                        💡 {task.whyExplanation}
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Buttons Row */}
                <div
                  className="flex items-center justify-between pt-2 border-t border-slate-800/70"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1.5">
                    {task.whyExplanation && (
                      <button
                        type="button"
                        onClick={() => onShowWhyModal(task.title, task.whyExplanation)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold border border-slate-700 flex items-center gap-1 transition"
                        title="عرض التفسير العلمي والفسيولوجي"
                      >
                        <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
                        <span>ليش؟</span>
                      </button>
                    )}

                    {onDeleteTask && (
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        className="p-1 rounded-lg text-slate-500 hover:text-red-400 transition"
                        title="حذف المهمة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* High Visibility Complete Task Button */}
                  <button
                    type="button"
                    onClick={(e) => handleToggle(task.id, e)}
                    className={`px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition active:scale-95 shadow-sm ${
                      isDone
                        ? 'bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/60'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/40'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isDone ? 'منجزة ✅ (إلغاء)' : 'إنجاز المهمة'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
