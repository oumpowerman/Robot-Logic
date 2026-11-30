import React, { useEffect, useMemo, useState } from 'react';
import { HelpCircle, Lock, Star } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal.tsx';
import { getAllStagesSummary, WORLDS } from '../../game/stages.ts';
import type { StageProgressRecord, WorldId } from '../../types/game.ts';

interface StageMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentStage: number;
  highestStage: number;
  isTeacher: boolean;
  progressMap: Record<number, StageProgressRecord>;
  onSelectStage: (stageNumber: number) => void;
}

export const StageMapModal: React.FC<StageMapModalProps> = ({
  isOpen,
  onClose,
  currentStage,
  highestStage,
  isTeacher,
  progressMap,
  onSelectStage,
}) => {
  const initialWorld = Math.min(5, Math.max(1, Math.ceil(currentStage / 20))) as WorldId;
  const [selectedWorld, setSelectedWorld] = useState<WorldId>(initialWorld);

  useEffect(() => {
    if (isOpen) {
      setSelectedWorld(Math.min(5, Math.max(1, Math.ceil(currentStage / 20))) as WorldId);
    }
  }, [isOpen, currentStage]);

  const allStages = useMemo(() => getAllStagesSummary(), []);
  const worldStages = useMemo(
    () => allStages.filter((s) => s.worldId === selectedWorld),
    [allStages, selectedWorld]
  );

  const worldMeta = WORLDS.find((w) => w.id === selectedWorld) ?? WORLDS[0];

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="แผนที่ภารกิจ 100 ด่าน"
      size="md"
      compact
    >
      <div className="space-y-2">
        {/* Compact 5-Column World Range Tabs */}
        <div className="grid grid-cols-5 gap-1">
          {WORLDS.map((world) => {
            const active = world.id === selectedWorld;
            const rangeText = world.rangeLabel.replace('ด่าน ', '');
            return (
              <button
                key={world.id}
                type="button"
                aria-label={`ดินแดนที่ ${world.id}: ${world.name} (${world.rangeLabel})`}
                onClick={() => setSelectedWorld(world.id)}
                className={`px-1.5 py-1 rounded-xl text-[11px] font-bold border transition-colors min-h-[28px] text-center truncate font-mono-num ${
                  active
                    ? 'bg-[#5658E5] text-white border-[#5658E5] shadow-xs'
                    : 'bg-[#F8FAFF] text-slate-600 border-[#E2E8F5] hover:bg-[#EEF2FF]'
                }`}
              >
                {rangeText}
              </button>
            );
          })}
        </div>

        {/* Slim Selected World Info Strip */}
        <div
          className="rounded-xl px-2.5 py-1 border border-[#E2E8F5] flex items-center justify-between gap-2"
          style={{ backgroundColor: worldMeta.pastelBg }}
        >
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold text-slate-800 truncate leading-tight">
              ดินแดน {worldMeta.id}: {worldMeta.name}
            </div>
            <div className="text-[10px] text-slate-600 truncate leading-tight">
              {worldMeta.description}
            </div>
          </div>
          <span className="text-[10px] font-bold text-[#5658E5] bg-white/80 px-1.5 py-0.5 rounded-md border border-[#E2E8F5] shrink-0">
            {worldMeta.gradeTag}
          </span>
        </div>

        {/* Compact 5x4 Stages Grid for Selected World */}
        <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
          {worldStages.map((stage) => {
            const unlocked = isTeacher || stage.stageNumber <= highestStage;
            const prog = progressMap[stage.stageNumber];
            const isCurrent = stage.stageNumber === currentStage;

            return (
              <button
                key={stage.stageNumber}
                type="button"
                disabled={!unlocked}
                aria-label={`ด่านที่ ${stage.stageNumber}${stage.hasQuiz ? ' (มีประตูคำถาม)' : ''}`}
                onClick={() => {
                  onSelectStage(stage.stageNumber);
                  onClose();
                }}
                className={`relative py-1 px-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 min-h-[38px] sm:min-h-[42px] transition-all ${
                  isCurrent
                    ? 'bg-[#EEF0FF] border-[#5658E5] ring-2 ring-[#5658E5]/25'
                    : unlocked
                      ? 'bg-white border-[#E2E8F5] hover:border-[#8B93F2] hover:bg-[#FAFBFD]'
                      : 'bg-slate-50 border-slate-200 opacity-55'
                }`}
              >
                {stage.hasQuiz && unlocked && (
                  <HelpCircle
                    className="w-2.5 h-2.5 text-[#7C3AED] absolute top-1 right-1"
                    aria-hidden="true"
                  />
                )}
                <span className="font-display text-xs sm:text-sm font-bold text-slate-800 tabular-nums leading-none">
                  {stage.stageNumber}
                </span>
                {unlocked ? (
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-2.5 h-2.5 ${
                          (prog?.stars ?? 0) >= s
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-slate-200 fill-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                ) : (
                  <Lock className="w-2.5 h-2.5 text-slate-400" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </BaseModal>
  );
};
