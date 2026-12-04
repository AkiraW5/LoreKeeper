import React from 'react';
import { platformStyle, hueOf } from './index';

export type OpenerMedia = 'game' | 'disc' | 'vhs' | 'book' | 'manga';

type CSSVars = React.CSSProperties & Record<`--${string}`, string | number>;

/** Arte da capa: a imagem, ou um gradiente estável pelo título. */
function artOf(title: string, cover?: string | null): React.CSSProperties {
  if (cover) return { backgroundImage: `url("${cover}")` };
  const h = hueOf(title);
  return { background: `radial-gradient(120% 85% at 30% 18%, hsl(${h} 68% 60%), hsl(${(h + 38) % 360} 62% 28%) 68%, hsl(${(h + 60) % 360} 55% 14%))` };
}

/**
 * Objeto 3D que abre na janela de detalhes: o estojo de jogo solta o disco,
 * o anime sai de um estojo de disco, filme e série saem da capa de locadora
 * e livro e mangá abrem a capa e folheiam. Fechar toca o caminho inverso.
 */
export default function MediaOpener({ media, title, cover, platform, closing }: {
  media: OpenerMedia;
  title: string;
  cover?: string | null;
  platform?: string | null;
  closing?: boolean;
}) {
  const art = artOf(title, cover);
  const cls = `mo mo-${media}${closing ? ' out' : ''}`;

  if (media === 'game' || media === 'disc') {
    const st = media === 'game' ? platformStyle(platform) : { band: '#5cc4f7', body: '#1458a8', ink: '#fff', label: 'HD · DISCO' };
    return (
      <div className={cls} aria-hidden="true" style={{ '--band': st.band, '--body': st.body, '--bink': st.ink } as CSSVars}>
        <div className="mo-obj">
          <div className="mo-backf" />
          <div className="mo-tray" />
          <div className="mo-spine"><b>{st.label}</b><span>{title}</span></div>
          <div className="mo-cd"><i className="lab" style={art} /></div>
          <div className="mo-lid">
            <div className="mo-front">
              <div className="mo-band"><b>{st.label}</b></div>
              <div className="mo-art" style={art}>{!cover && <span>{title}</span>}</div>
              <i className="mo-wrap" />
            </div>
            <div className="mo-inside" />
          </div>
        </div>
      </div>
    );
  }

  if (media === 'vhs') {
    return (
      <div className={cls} aria-hidden="true">
        <div className="mo-obj">
          <div className="mo-tape">
            <div className="tl"><span>{title}</span></div>
            <div className="tw"><i className="reel" /><i className="reel" /></div>
          </div>
          <div className="mo-sleeve">
            <div className="mo-art" style={art}>{!cover && <span>{title}</span>}</div>
            <div className="sb"><b>VÍDEO</b><i /></div>
            <i className="mo-wrap" />
          </div>
        </div>
      </div>
    );
  }

  // livro e mangá (mangá abre da direita para a esquerda)
  return (
    <div className={cls} aria-hidden="true">
      <div className="mo-obj">
        <div className="mo-bback" />
        <div className="mo-pages"><i /><i /><i /><i /><i /><i /><i /></div>
        <div className="mo-leaf l0" />
        <div className="mo-leaf l1" />
        <div className="mo-leaf l2" />
        <div className="mo-cover">
          <div className="mo-art" style={art}>{!cover && <span>{title}</span>}</div>
          <div className="mo-endp" />
        </div>
      </div>
    </div>
  );
}

/** Quanto tempo a animação de fechar leva (ms). */
export const OPENER_CLOSE_MS = 620;
