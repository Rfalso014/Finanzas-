import { describe, expect, it } from 'vitest'
import { leerPreferencia, resolverTema } from '../src/tema/tema'

describe('tema', () => {
  it('sigue al teléfono cuando está en automático', () => {
    expect(resolverTema('sistema', true)).toBe('oscuro')
    expect(resolverTema('sistema', false)).toBe('claro')
  })

  it('respeta la elección del usuario aunque el teléfono diga otra cosa', () => {
    expect(resolverTema('claro', true)).toBe('claro')
    expect(resolverTema('oscuro', false)).toBe('oscuro')
  })

  it('vuelve a automático si el valor guardado no es válido', () => {
    expect(leerPreferencia(null)).toBe('sistema')
    expect(leerPreferencia('morado')).toBe('sistema')
    expect(leerPreferencia('oscuro')).toBe('oscuro')
  })
})
