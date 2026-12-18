// Genera el ícono de Focus Care (tacómetro) en PNG.
// Uso: swift scripts/generar-icono.swift <salida.png> <tamaño> <modo>
// Assets actuales: icon.png 1024 completo · android-icon-foreground.png 512 frente ·
//   android-icon-background.png 512 fondo · android-icon-monochrome.png 432 mono ·
//   splash-icon.png 512 splash · favicon.png 48 completo (todos en assets/images/)
// modos: completo | frente | fondo | mono | splash
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
let salida = args[1]
let S = CGFloat(Int(args[2])!)
let modo = args[3]

func rgb(_ hex: UInt32, _ a: CGFloat = 1) -> CGColor {
  CGColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
          blue: CGFloat(hex & 0xFF) / 255, alpha: a)
}
let grafito = 0x0E1013 as UInt32, grafitoClaro = 0x232830 as UInt32
let ambar = 0xF5A524 as UInt32, rojo = 0xF04438 as UInt32, apagado = 0x3A404A as UInt32
let mono = modo == "mono"

let ctx = CGContext(data: nil, width: Int(S), height: Int(S), bitsPerComponent: 8, bytesPerRow: 0,
                    space: CGColorSpace(name: CGColorSpace.sRGB)!,
                    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
ctx.setShouldAntialias(true)
ctx.interpolationQuality = .high

// Fondo
if modo == "completo" || modo == "fondo" {
  let grad = CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB)!,
                        colors: [rgb(grafitoClaro), rgb(grafito)] as CFArray, locations: [0, 1])!
  ctx.drawRadialGradient(grad, startCenter: CGPoint(x: S / 2, y: S * 0.55), startRadius: 0,
                         endCenter: CGPoint(x: S / 2, y: S / 2), endRadius: S * 0.75, options: [.drawsAfterEndLocation])
}
if modo == "fondo" {
  let img = ctx.makeImage()!
  let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: salida) as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(d, img, nil); CGImageDestinationFinalize(d); exit(0)
}

// Escala del dibujo: Android adaptativo necesita zona segura (~62 %).
let escala: CGFloat = (modo == "frente" || modo == "mono") ? 0.62 : (modo == "splash" ? 0.95 : 0.80)
let c = CGPoint(x: S / 2, y: S * 0.47)
let R = S * 0.5 * escala            // radio exterior del tacómetro
let inicio: CGFloat = 210, barrido: CGFloat = 240
let rad = { (g: CGFloat) in g * .pi / 180 }
let punto = { (g: CGFloat, r: CGFloat) in CGPoint(x: c.x + cos(rad(g)) * r, y: c.y + sin(rad(g)) * r) }

// Marcas (ticks)
let n = 25, valor: CGFloat = 0.62
for i in 0..<n {
  let f = CGFloat(i) / CGFloat(n - 1)
  let g = inicio - f * barrido
  let largo = i % 4 == 0
  let r1 = R * (largo ? 0.74 : 0.82), r2 = R * 0.95
  let color: UInt32 = f > 0.80 ? rojo : (f <= valor + 0.001 ? ambar : apagado)
  ctx.setStrokeColor(mono ? rgb(0xFFFFFF, f <= valor + 0.001 || f > 0.8 ? 1 : 0.45) : rgb(color))
  ctx.setLineWidth(R * (largo ? 0.075 : 0.045))
  ctx.setLineCap(.round)
  ctx.move(to: punto(g, r1)); ctx.addLine(to: punto(g, r2)); ctx.strokePath()
}

// Aguja
let gAguja = inicio - valor * barrido
let punta = punto(gAguja, R * 0.66)
let base1 = punto(gAguja + 90, R * 0.055), base2 = punto(gAguja - 90, R * 0.055)
let cola = punto(gAguja + 180, R * 0.14)
ctx.setFillColor(mono ? rgb(0xFFFFFF) : rgb(0xF2F4F7))
ctx.move(to: punta); ctx.addLine(to: base1); ctx.addLine(to: cola); ctx.addLine(to: base2); ctx.closePath(); ctx.fillPath()

// Centro
ctx.setFillColor(mono ? rgb(0xFFFFFF) : rgb(ambar))
ctx.fillEllipse(in: CGRect(x: c.x - R * 0.13, y: c.y - R * 0.13, width: R * 0.26, height: R * 0.26))
if !mono {
  ctx.setFillColor(rgb(grafito))
  ctx.fillEllipse(in: CGRect(x: c.x - R * 0.055, y: c.y - R * 0.055, width: R * 0.11, height: R * 0.11))
}

// Gota (mantenimiento) bajo el centro: barra de "nivel"
let anchoBarra = R * 0.62, altoBarra = R * 0.07
let yBarra = c.y - R * 0.52
let barra = CGRect(x: c.x - anchoBarra / 2, y: yBarra, width: anchoBarra, height: altoBarra)
ctx.setFillColor(mono ? rgb(0xFFFFFF, 0.45) : rgb(apagado))
ctx.addPath(CGPath(roundedRect: barra, cornerWidth: altoBarra / 2, cornerHeight: altoBarra / 2, transform: nil)); ctx.fillPath()
let lleno = CGRect(x: barra.minX, y: barra.minY, width: anchoBarra * 0.7, height: altoBarra)
ctx.setFillColor(mono ? rgb(0xFFFFFF) : rgb(ambar))
ctx.addPath(CGPath(roundedRect: lleno, cornerWidth: altoBarra / 2, cornerHeight: altoBarra / 2, transform: nil)); ctx.fillPath()

let img = ctx.makeImage()!
let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: salida) as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(d, img, nil); CGImageDestinationFinalize(d)
