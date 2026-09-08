import { Timer } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { formatTime } from '../../utils/gameLogic';
import { t } from '../../i18n';

interface Props { elapsedSeconds: number }

export function GameTimer({ elapsedSeconds }: Props) {
  const { language } = useSettingsStore();

  return (
    <div className="flex items-center justify-between px-1">
      <span className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
        <Timer size={13} strokeWidth={2} />
        <span>{t(language, 'timer')}</span>
      </span>
      <span className="text-xl font-black tabular-nums text-indigo-400">
        {formatTime(elapsedSeconds, language)}
      </span>
    </div>
  );
}
