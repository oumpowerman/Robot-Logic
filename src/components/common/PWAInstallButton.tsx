import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall.ts';
import { BaseModal } from '../ui/BaseModal.tsx';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="ติดตั้งแอป RoboLogic ลงหน้าจอมือถือหรือคอมพิวเตอร์"
        className={
          compact
            ? 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#047857] border border-[#A7F3D0] text-xs font-bold transition-colors min-h-[36px] shrink-0'
            : 'inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#047857] border border-[#A7F3D0] text-xs font-bold transition-colors min-h-[44px]'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>ติดตั้งแอป</span>
      </button>

      <BaseModal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
        title="ติดตั้งแอป RoboLogic Studio (PWA)"
        subtitle="เพิ่มไอคอนลงหน้าจอหลักเพื่อเข้าเล่นเต็มจอและใช้งานออฟไลน์ได้"
        size="sm"
        compact
      >
        <div className="space-y-2.5 text-xs text-slate-700">
          {isIOS ? (
            <div className="p-2.5 rounded-xl bg-[#F4F6FF] border border-[#DCE3FA] space-y-1.5">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Share className="w-3.5 h-3.5 text-[#5658E5]" />
                สำหรับ iPhone / iPad (Safari)
              </div>
              <ol className="list-decimal list-inside space-y-1 text-slate-600">
                <li>
                  แตะปุ่ม <strong>แชร์ (Share)</strong> ด้านล่างหรือด้านบนของ Safari
                </li>
                <li>
                  เลื่อนลงแล้วเลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong>
                </li>
                <li>
                  แตะ <strong>เพิ่ม (Add)</strong> มุมขวาบนเพื่อติดตั้งแอป
                </li>
              </ol>
            </div>
          ) : (
            <div className="p-2.5 rounded-xl bg-[#F4F6FF] border border-[#DCE3FA] space-y-1.5">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#5658E5]" />
                สำหรับ Android / Chrome / Edge
              </div>
              <ol className="list-decimal list-inside space-y-1 text-slate-600">
                <li>
                  หากเปิดผ่านลิงก์เต็ม ให้แตะไอคอน <strong>ติดตั้งแอป</strong> บนแถบที่อยู่ (Address Bar) หรือเมนูมุมขวาบน (⋮)
                </li>
                <li>
                  เลือก <strong>ติดตั้งแอป (Install app)</strong> หรือ <strong>เพิ่มลงในหน้าจอหลัก</strong>
                </li>
              </ol>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowGuideModal(false)}
            className="w-full py-2 rounded-xl bg-[#5658E5] text-white font-bold text-xs min-h-[36px]"
          >
            เข้าใจแล้ว
          </button>
        </div>
      </BaseModal>
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-14 sm:bottom-4 left-3 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>โหมดออฟไลน์ — เล่นด่าน 1–100 และชาเลนจ์รายวันต่อได้ตามปกติ</span>
    </div>
  );
};
