import { Window } from './Phone';
import StageEffects from './StageEffects';

/**
 * Composición en capas del hero: capturas reales de la grabación con perspectiva.
 * Se renderiza en el servidor; el paralaje de scroll es CSS y la inclinación con el puntero
 * (Motion) se carga bajo demanda solo en escritorio.
 */
export default function HeroStage({ t }) {
  return (
    <div className="stage" data-stage>
      <div className="stage-ring" aria-hidden="true" />
      <div className="stage-3d">
        <div className="layer layer-console">
          <Window name="consola" alt={t.stageAlt.console} title={t.stageConsole} priority />
        </div>
        <div className="layer layer-owner">
          <figure className="phone">
            <img src="/media/ui/chat-dueno.webp" alt={t.stageAlt.owner} width="586" height="988" fetchPriority="high" decoding="async" />
            <figcaption className="tag">{t.stageOwner}</figcaption>
          </figure>
        </div>
        <div className="layer layer-buyer">
          <figure className="phone">
            <img src="/media/ui/chat-comprador.webp" alt={t.stageAlt.buyer} width="586" height="988" loading="lazy" decoding="async" />
            <figcaption className="tag">{t.stageBuyer}</figcaption>
          </figure>
        </div>
      </div>
      <p className="stage-badge"><span className="rec" aria-hidden="true" />{t.stageBadge}</p>
      <StageEffects />
    </div>
  );
}
