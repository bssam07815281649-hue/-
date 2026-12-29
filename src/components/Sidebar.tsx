import React from 'react';
import { User } from 'firebase/auth';
import {
  LayoutDashboard,
  Layers,
  CalendarCheck,
  Skull,
  Stethoscope,
  Wheat,
  Scale,
  Receipt,
  DollarSign,
  Bot,
  GraduationCap,
  GitCompare,
  FileText,
  Settings,
  X,
  Cloud,
  Sun
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  activeBatchMortalityToday?: number;
  unresolvedHealthIssuesCount?: number;
  totalActiveAlertsCount?: number;
  onOpenInstallModal?: () => void;
  currentUser?: User | null;
  onOpenAuthModal?: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeColor?: string;
  highlight?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isOpen,
  setIsOpen,
  activeBatchMortalityToday = 0,
  unresolvedHealthIssuesCount = 0,
  totalActiveAlertsCount = 0,
  currentUser,
}) => {
  const navSections: NavSection[] = [
    {
      title: 'إدارة الوجبة والعمليات اليومية',
      items: [
        { id: 'dashboard', label: 'الرئيسية (Dashboard)', icon: LayoutDashboard },
        { id: 'daily_log', label: 'السجل اليومي (Daily Log)', icon: CalendarCheck },
        {
          id: 'mortality',
          label: 'سجل الهلاكات (Mortality)',
          icon: Skull,
          badge: activeBatchMortalityToday > 0 ? `${activeBatchMortalityToday} اليوم` : undefined,
          badgeColor: 'bg-red-500/20 text-red-300 border-red-500/30',
        },
        {
          id: 'expenses',
          label: 'المصروفات والتكاليف (Expenses)',
          icon: Receipt,
        },
        { id: 'feed_water', label: '🌾💧 استهلاك العلف والماء (Feed & Water)', icon: Wheat },
      ],
    },
    {
      title: 'الرعاية والصحة',
      items: [
        {
          id: 'health_program',
          label: '🩺 البرنامج الصحي واللقاحات والأدوية',
          icon: Stethoscope,
        },
        { id: 'lighting', label: '💡 نظام الإضاءة والظلام', icon: Sun },
        { id: 'weights', label: '⚖️ الأوزان والنمو ومعدل التحويل (Weights)', icon: Scale },
      ],
    },
    {
      title: 'المالية والاقتصاد والبيع',
      items: [
        {
          id: 'diagnostics',
          label: 'التشخيص والتحليل (Diagnostics)',
          icon: Stethoscope,
          badge: unresolvedHealthIssuesCount > 0 ? `${unresolvedHealthIssuesCount}` : undefined,
          badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        },
        { id: 'sales', label: 'البيع والربح النهائي (Sales)', icon: DollarSign },
      ],
    },
    {
      title: 'الذاكرة التاريخية والمقارنة',
      items: [
        { id: 'compare', label: 'مقارنة الوجبات (Compare Batches)', icon: GitCompare },
      ],
    },
    {
      title: 'المستشار الذكي والتعليم والنظام',
      items: [
        { id: 'batch', label: 'الوجبة الحالية (Current Batch)', icon: Layers },
        {
          id: 'chat',
          label: '🧠 اسأل المربي الذكي (AI Advisor)',
          icon: Bot,
        },
        { id: 'academy', label: 'أكاديمية المربي (27 درساً)', icon: GraduationCap },
        { id: 'report', label: 'التقرير الختامي (Final Report)', icon: FileText },
        {
          id: 'cloud_account',
          label: '☁️ حساب Google والنسخ الاحتياطي',
          icon: Cloud,
          badge: currentUser ? 'متصل' : undefined,
          badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        },
        { id: 'settings', label: '⚙️ الإعدادات والنسخ الاحتياطي', icon: Settings },
      ],
    },
  ];

  const handleSelect = (id: string) => {
    setActiveTab(id);
    if (window.innerWidth < 1024) {
      setIsOpen(false);
    }
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 lg:hidden"
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed top-0 bottom-0 right-0 z-50 w-72 bg-slate-900 border-l border-slate-800 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full'
        }`}
      >
        {/* Top Header inside sidebar */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-lg select-none">
              🐔
            </div>
            <div>
              <span className="font-bold text-sm text-slate-100 block">نظام إدارة الحقل</span>
              <span className="text-[11px] text-slate-400">Poultry Farm Expert</span>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {navSections.map((section, idx) => (
            <div key={idx} className="space-y-1">
              <h2 className="text-[11px] font-semibold text-slate-400 px-3 pb-1 tracking-wider">
                {section.title}
              </h2>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;

                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition text-right group ${
                        isActive
                          ? 'bg-emerald-600 text-white font-bold shadow-md shadow-emerald-900/50'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 transition ${
                            isActive
                              ? 'text-white'
                              : 'text-slate-400 group-hover:text-emerald-400'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>

                      {item.badge && (
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${
                            item.badgeColor || 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
};
