import { eased } from '@botzcore/ui/look';

/** En el teléfono, un chat llega desde la derecha y se va por ella, sobre la lista, que no se mueve. */
export const slide = (_: Element, phone: boolean) => ({ ...eased(phone ? 340 : 0), css: (_: number, u: number) => `transform: translateX(${u * 100}%)` });
