import { Window } from './Phone';
import HeroFlow from './HeroFlow';
import StageEffects from './StageEffects';

/**
 * Composición en capas del hero: la consola real (captura de la grabación) al fondo y, al frente,
 * una escena ilustrativa animada con nota de voz, confirmación, venta registrada e inventario actualizado.
 * Se renderiza en el servidor; la inclinación con el puntero (Motion) se carga bajo demanda solo en escritorio.
 */
export default function HeroStage({ t, flow }) {
  return (
    <div className="stage" data-stage>
      <div className="stage-ring" aria-hidden="true" />
      <div className="stage-3d">
        <div className="layer layer-console" aria-hidden="true">
          <Window name="consola" alt="" title={t.stageConsole} priority />
        </div>
        <div className="layer layer-flow">
          <HeroFlow t={flow} />
        </div>
      </div>
      <p className="stage-badge"><span className="rec" aria-hidden="true" />{t.stageBadge}</p>
      <StageEffects />
    </div>
  );
}
