import type { CSSProperties, MouseEventHandler, ReactNode } from 'react';
import { useDialog } from '../lib/useDialog';

// Per le finestre scritte dentro una pagina ({aperta && <Dialogo ...>}):
// un hook non si puo' chiamare dentro una condizione, un componente si'.
export default function Dialogo({ onClose, labelledBy, style, onClick, children }: {
  onClose: () => void;
  labelledBy: string;
  style: CSSProperties;
  onClick?: MouseEventHandler<HTMLDivElement>;
  children: ReactNode;
}) {
  const dialogo = useDialog(onClose);
  return (
    <div {...dialogo} role="dialog" aria-modal="true" aria-labelledby={labelledBy} style={style} onClick={onClick}>
      {children}
    </div>
  );
}
