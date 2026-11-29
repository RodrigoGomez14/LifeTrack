/**
 * Spring de asentado de los carruseles horizontales (meses/semanas).
 *
 * El spring anterior (200/28) tardaba ~0.7 s en considerarse terminado; como
 * el cambio de mes se dispara recién en `.then()`, ese tiempo se percibía como
 * delay después de soltar el dedo. Con estos valores el panel queda centrado
 * en ~0.25 s y el estado se actualiza sin esperar el micro-settle final.
 */
export const CAROUSEL_SPRING = {
  type: 'spring',
  stiffness: 600,
  damping: 45,
  restDelta: 1,
  restSpeed: 50,
};
