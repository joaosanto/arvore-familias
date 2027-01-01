// Máscaras das fotografias, tudo neste Mac: swiftc -O recortes.swift -o recortes; ./recortes in/*.jpg > n.txt (pastas o2 e o3 ao lado); depois recortes.py. As fotografias nunca entram no git.
import Vision;import CoreImage
let a=CommandLine.arguments,ctx=CIContext(),cs=CGColorSpace(name:CGColorSpace.linearGray)!
func grava(_ b:CVPixelBuffer,_ e:CGRect,_ p:String){var m=CIImage(cvPixelBuffer:b);m=m.transformed(by:CGAffineTransform(scaleX:e.width/m.extent.width,y:e.height/m.extent.height));try? ctx.writePNGRepresentation(of:m,to:URL(fileURLWithPath:p),format:.L8,colorSpace:cs)}
for f in a.dropFirst(){let u=URL(fileURLWithPath:f),n=u.deletingPathExtension().lastPathComponent;guard let im=CIImage(contentsOf:u,options:[.applyOrientationProperty:true]) else{continue}
 let big=im.transformed(by:CGAffineTransform(scaleX:3,y:3))
 let h=VNImageRequestHandler(ciImage:big),g=VNGenerateForegroundInstanceMaskRequest(),p=VNGeneratePersonInstanceMaskRequest();let q0=VNDetectFaceRectanglesRequest();try? h.perform([g,p,q0])
 let cara=(q0.results ?? []).map{Float($0.boundingBox.height)}.max() ?? 0;var quantos=0
 if let r=g.results?.first,let b=try? r.generateScaledMaskForImage(forInstances:r.allInstances,from:h){grava(b,im.extent,"o2/\(n).png")}
 if let r=p.results?.first{var best=1,ar=0.0;let l=r.instanceMask;CVPixelBufferLockBaseAddress(l,.readOnly);let w=CVPixelBufferGetWidth(l),hh=CVPixelBufferGetHeight(l),bp=CVPixelBufferGetBytesPerRow(l),q=CVPixelBufferGetBaseAddress(l)!.assumingMemoryBound(to:UInt8.self);var c=[Double](repeating:0,count:256)
  for y in 0..<hh{for x in 0..<w{let dx=(Double(x)/Double(w)-0.5)*2;c[Int(q[y*bp+x])]+=1-0.7*abs(dx)}};CVPixelBufferUnlockBaseAddress(l,.readOnly)
  for i in r.allInstances where c[i]>ar{ar=c[i];best=i}
  if let b=try? r.generateScaledMaskForImage(forInstances:IndexSet(integer:best),from:h){grava(b,im.extent,"o3/\(n).png")};quantos=r.allInstances.count}
 print(n,quantos,cara)}
