// Usage: swift cutout.swift <input> <output.png>
// Uses Apple Vision foreground instance mask to produce a transparent PNG cropped to the subject.
import Foundation
import Vision
import CoreImage
import CoreImage.CIFilterBuiltins
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: cutout in out"); exit(1) }
let inURL = URL(fileURLWithPath: args[1])
let outURL = URL(fileURLWithPath: args[2])

guard let ci = CIImage(contentsOf: inURL, options: [.applyOrientationProperty: true]) else { print("cannot read"); exit(1) }
let handler = VNImageRequestHandler(ciImage: ci)
let req = VNGenerateForegroundInstanceMaskRequest()
do { try handler.perform([req]) } catch { print("vision error \(error)"); exit(1) }
guard let obs = req.results?.first else { print("no subject"); exit(2) }
let ctx = CIContext()
func save(_ set: IndexSet, _ url: URL) throws {
  let buf = try obs.generateMaskedImage(ofInstances: set, from: handler, croppedToInstancesExtent: true)
  let masked = CIImage(cvPixelBuffer: buf)
  guard let cg = ctx.createCGImage(masked, from: masked.extent) else { return }
  let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, cg, nil); CGImageDestinationFinalize(dest)
  print("ok \(url.lastPathComponent) \(cg.width)x\(cg.height)")
}
if args.count > 3 && args[3] == "split" {
  for i in obs.allInstances { try save(IndexSet(integer: i), outURL.deletingPathExtension().appendingPathExtension("\(i).png")) }
} else { try save(obs.allInstances, outURL) }
