import React, { useState } from 'react';
import { Award, Check, Coins, Gift, Sparkles } from 'lucide-react';
import { SHOP_ITEMS } from '../../game/shopCatalog.ts';
import type { RobotCosmetics, ShopItem, UserProfile } from '../../types/game.ts';
import { RobotSprite } from '../game/RobotSprite.tsx';
import { BaseModal } from '../ui/BaseModal.tsx';
import { soundEngine } from '../../game/sound.ts';

interface RobotShopViewProps {
  profile: UserProfile;
  onBuyOrEquip: (item: ShopItem) => Promise<void>;
}

const CATEGORIES: Array<{ id: ShopItem['category']; label: string }> = [
  { id: 'chassis', label: 'สีตัวถังหุ่นยนต์' },
  { id: 'hat', label: 'หมวกและของตกแต่ง' },
  { id: 'visor', label: 'ดวงตา LED' },
  { id: 'reward', label: 'แลกของรางวัลพิเศษ' },
];

export const RobotShopView: React.FC<RobotShopViewProps> = ({
  profile,
  onBuyOrEquip,
}) => {
  const [category, setCategory] = useState<ShopItem['category']>('chassis');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [redeemedCert, setRedeemedCert] = useState<ShopItem | null>(null);

  const items = SHOP_ITEMS.filter((i) => i.category === category);

  const isEquipped = (item: ShopItem): boolean => {
    if (item.category === 'chassis') return profile.robotConfig.chassis === item.value;
    if (item.category === 'hat') return profile.robotConfig.hat === item.value;
    if (item.category === 'visor') return profile.robotConfig.visor === item.value;
    return false;
  };

  const handleAction = async (item: ShopItem) => {
    setErrorMsg(null);
    setBusyId(item.id);
    try {
      await onBuyOrEquip(item);
      soundEngine.playCollect();
      if (item.category === 'reward') {
        setRedeemedCert(item);
      }
    } catch (err: unknown) {
      soundEngine.playBump();
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถทำรายการได้');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5">
      {/* Live Robot Studio Preview */}
      <div className="lg:col-span-4 bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-4 sm:p-6 flex flex-col items-center text-center space-y-3 sm:space-y-4">
        <div className="w-full flex items-center justify-between text-xs font-semibold text-slate-500">
          <span>ห้องแต่งตัวหุ่นยนต์</span>
          <span className="inline-flex items-center gap-1 font-mono-num text-amber-600 font-bold text-sm">
            <Coins className="w-4 h-4" />
            {profile.coins} เหรียญ
          </span>
        </div>

        <div className="w-36 h-36 sm:w-48 sm:h-48 rounded-3xl bg-[#F4F6FF] border border-[#DCE3FA] flex items-center justify-center p-3">
          <RobotSprite config={profile.robotConfig} size={132} className="max-w-full max-h-full" />
        </div>

        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-800">{profile.displayName}</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {profile.classroom} · ปลดล็อกแล้ว {profile.unlockedItems.length} รายการ
          </p>
        </div>

        <div className="w-full p-3 sm:p-3.5 rounded-2xl bg-[#FAFBFD] border border-[#EEF2FA] text-xs text-slate-600 text-left space-y-1">
          <div className="font-semibold text-slate-700 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#5658E5]" />
            วิธีรับเหรียญดาวเพิ่ม
          </div>
          <p>ผ่านด่านใหม่ (+30–50 เหรียญ), ทำชาเลนจ์รายวัน (+80 เหรียญ) หรือชนะประลอง 1v1 (+45 เหรียญ)</p>
        </div>
      </div>

      {/* Shop Catalog Grid */}
      <div className="lg:col-span-8 bg-white rounded-2xl sm:rounded-3xl border border-[#E2E8F5] p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 p-1 bg-[#F3F6FD] rounded-2xl border border-[#E2E8F5]">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap text-center min-h-[40px] truncate ${
                category === c.id
                  ? 'bg-white text-[#5658E5] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] text-xs sm:text-sm text-[#BE123C] font-medium">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {items.map((item) => {
            const owned =
              item.price === 0 || profile.unlockedItems.includes(item.id);
            const equipped = isEquipped(item);
            const canAfford = profile.coins >= item.price;

            return (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                  equipped
                    ? 'bg-[#EEF2FF] border-[#5658E5]'
                    : 'bg-[#FAFBFD] border-[#E2E8F5]'
                }`}
              >
                <div className="flex items-start gap-3">
                  {item.category === 'reward' ? (
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${item.accentHex}22`, color: item.accentHex }}
                    >
                      <Gift className="w-6 h-6" />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-white border border-[#E2E8F5] flex items-center justify-center shrink-0">
                      <RobotSprite
                        config={{
                          ...profile.robotConfig,
                          [item.category]: item.value,
                        } as RobotCosmetics}
                        size={42}
                      />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-slate-800">{item.name}</h4>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-mono-num text-xs font-bold text-amber-600">
                    {item.price === 0 ? 'ฟรี' : `${item.price} เหรียญ`}
                  </span>

                  <button
                    type="button"
                    disabled={
                      busyId === item.id ||
                      equipped ||
                      (!owned && !canAfford)
                    }
                    onClick={() => handleAction(item)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold min-h-[40px] transition-colors ${
                      equipped
                        ? 'bg-[#5658E5] text-white'
                        : owned && item.category !== 'reward'
                          ? 'bg-white border border-[#5658E5] text-[#5658E5] hover:bg-[#EEF2FF]'
                          : canAfford
                            ? 'bg-[#10B981] hover:bg-[#059669] text-white'
                            : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        กำลังสวมใส่
                      </>
                    ) : owned && item.category !== 'reward' ? (
                      'สวมใส่'
                    ) : item.category === 'reward' ? (
                      'แลกของรางวัล'
                    ) : (
                      'ปลดล็อก'
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Redeemed Reward Certificate Modal */}
      <BaseModal
        isOpen={Boolean(redeemedCert)}
        onClose={() => setRedeemedCert(null)}
        title="แลกของรางวัลพิเศษสำเร็จ!"
        size="sm"
        compact
        footer={
          <button
            type="button"
            onClick={() => setRedeemedCert(null)}
            className="px-4 py-2 rounded-xl bg-[#5658E5] text-white text-xs sm:text-sm font-bold min-h-[38px]"
          >
            ตกลง
          </button>
        }
      >
        {redeemedCert && (
          <div className="p-3.5 rounded-xl bg-[#FFFDF2] border border-[#FDE68A] text-center space-y-1.5">
            <Award className="w-8 h-8 text-amber-500 mx-auto" />
            <div className="text-[11px] font-semibold text-amber-700">เกียรติบัตรดิจิทัล RoboLogic Studio</div>
            <h4 className="text-sm sm:text-base font-bold text-slate-800">{redeemedCert.name}</h4>
            <p className="text-xs text-slate-600">
              มอบให้แก่ <strong>{profile.displayName}</strong> ({profile.classroom})
            </p>
            <p className="text-[11px] text-slate-500">{redeemedCert.description}</p>
          </div>
        )}
      </BaseModal>
    </div>
  );
};
