import { type CSSProperties, useEffect, useState } from 'react';
import { strings } from '../strings';
import { theme } from '../theme';

const CONFIRM_MS = 3000;

type Action = 'stop' | 'restart';

const BUTTON: CSSProperties = {
  minHeight: 36,
  minWidth: 76,
  padding: '0 12px',
  borderRadius: 8,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  touchAction: 'manipulation',
  userSelect: 'none',
  WebkitUserSelect: 'none',
};

/**
 * The host's way out of a round, over whichever game is showing. Each button asks twice: a stray
 * tap in the middle of a race must not end it for everyone.
 */
export function RoundControls({
  onStop,
  onRestart,
}: {
  onStop: () => void;
  onRestart: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState<Action | null>(null);

  useEffect(() => {
    if (asking === null) return;
    const timer = setTimeout(() => setAsking(null), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [asking]);

  const buttons: { action: Action; label: string; send: () => void }[] = [
    { action: 'stop', label: strings.roundControls.stop, send: onStop },
    { action: 'restart', label: strings.roundControls.restart, send: onRestart },
  ];

  return (
    <div
      data-testid="round-controls"
      style={{
        position: 'fixed',
        // Above the countdown veil (2) and the frame readout (10): it must stay tappable.
        zIndex: 20,
        // The right edge at mid-height, stacked: the top corners hold the games' bars, standings
        // and kill feed, the bottom the touch controls and the sound button. The middle of the
        // right edge is the only strip no screen draws on, and the car and the bikes sit centred.
        top: '50%',
        transform: 'translateY(-50%)',
        right: 'calc(env(safe-area-inset-right, 0px) + 4px)',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      <button
        type="button"
        data-testid="round-menu"
        aria-expanded={open}
        aria-label={strings.roundControls.menu}
        style={{
          ...BUTTON,
          minHeight: 44,
          minWidth: 44,
          alignSelf: 'flex-end',
          background: theme.surface,
          color: theme.text,
          border: `1px solid ${theme.border}`,
        }}
        onClick={(event) => {
          if (event.detail > 0) event.currentTarget.blur();
          setAsking(null);
          setOpen(!open);
        }}
      >
        {open ? '×' : '•••'}
      </button>
      {open &&
        buttons.map(({ action, label, send }) => {
          const sure = asking === action;
          return (
            <button
              key={action}
              type="button"
              data-testid={`round-${action}`}
              onClick={(event) => {
                // A pointer's click, and any click that sends, lets go of focus: a button that kept it
                // would answer the Space or Enter the player is driving or clicking with. Only a
                // keyboard's own first press stays, so Enter can confirm on the same button.
                if (event.detail > 0 || sure) event.currentTarget.blur();
                if (!sure) {
                  setAsking(action);
                  return;
                }
                setAsking(null);
                setOpen(false);
                send();
              }}
              // A focused button turns Space into a click on keyup; the games own Space.
              onKeyUp={(event) => {
                if (event.code === 'Space') event.preventDefault();
              }}
              style={{
                ...BUTTON,
                border: `1px solid ${sure ? theme.gold : theme.border}`,
                background: sure ? theme.gold : theme.surface,
                color: sure ? theme.bg : theme.text,
              }}
            >
              {sure ? strings.roundControls.sure : label}
            </button>
          );
        })}
    </div>
  );
}
