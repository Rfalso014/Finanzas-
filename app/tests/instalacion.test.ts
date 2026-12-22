import { expect, it } from 'vitest'
import { detectarEntorno } from '../src/pwa/instalacion'

it('reconoce dónde se abrió la app', () => {
  const chrome = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
  expect(detectarEntorno(chrome, 5)).toBe('android')
  expect(detectarEntorno(chrome.replace('; K)', '; K; wv)'), 5)).toBe('incrustado')
  expect(detectarEntorno('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) CriOS/143.0 Mobile Safari/604.1', 5)).toBe('iphone')
  expect(detectarEntorno('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/19.0 Safari/605.1.15', 5)).toBe('iphone')
  expect(detectarEntorno('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0 Safari/537.36', 0)).toBe('pc')
})
