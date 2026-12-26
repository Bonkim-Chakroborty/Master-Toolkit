import { CheckCircle2, Circle, Clock } from 'lucide-react';
import { APPROVED_ROADMAP } from '../config/roadmap';
import { useI18n } from '../i18n/I18nContext';

export function RoadmapView() {
  const { t, pick } = useI18n();

  return (
    <div className="space-y-8">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {t.roadmap.title}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl leading-relaxed">
          {t.roadmap.subtitle}
        </p>
      </header>

      <div className="space-y-5">
        {APPROVED_ROADMAP.map((phase) => {
          const isActive = phase.status === 'active';
          return (
            <section
              key={phase.phaseNumber}
              className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden"
            >
              <div className="p-5 sm:p-6 border-b border-[#F1F5F9] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="space-y-1 max-w-2xl">
                  <p className="text-xs text-[#64748B] tabular-nums">
                    {pick(phase.weekRange)}
                    <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">
                      ·
                    </span>
                    <span
                      className={
                        isActive ? 'text-[#1D4ED8] font-medium' : 'text-[#64748B]'
                      }
                    >
                      {isActive ? t.roadmap.phaseActive : t.roadmap.phaseScheduled}
                    </span>
                  </p>
                  <h2 className="text-lg font-semibold text-[#0F172A]">
                    {pick(phase.title)}
                  </h2>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    {pick(phase.summary)}
                  </p>
                </div>
              </div>

              <ul className="divide-y divide-[#F1F5F9]">
                {phase.milestones.map((item) => {
                  const statusMeta =
                    item.status === 'completed'
                      ? {
                          icon: (
                            <CheckCircle2
                              className="w-4 h-4 text-[#15803D] shrink-0"
                              aria-hidden="true"
                            />
                          ),
                          label: t.roadmap.milestoneDone,
                          textClass: 'text-[#15803D]',
                        }
                      : item.status === 'in_progress'
                        ? {
                            icon: (
                              <Clock
                                className="w-4 h-4 text-[#1D4ED8] shrink-0"
                                aria-hidden="true"
                              />
                            ),
                            label: t.roadmap.milestoneProgress,
                            textClass: 'text-[#1D4ED8]',
                          }
                        : {
                            icon: (
                              <Circle
                                className="w-4 h-4 text-[#CBD5E1] shrink-0"
                                aria-hidden="true"
                              />
                            ),
                            label: t.roadmap.milestoneScheduled,
                            textClass: 'text-[#64748B]',
                          };

                  return (
                    <li
                      key={item.id}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-5 sm:px-6 py-3.5"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        {statusMeta.icon}
                        <span className="text-sm text-[#0F172A]">{pick(item.title)}</span>
                      </div>
                      <span
                        className={`text-xs font-medium whitespace-nowrap shrink-0 pl-7 sm:pl-0 ${statusMeta.textClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
