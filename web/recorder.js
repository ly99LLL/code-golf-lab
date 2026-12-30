/* Capture only. The output of this node stays silent. */
class LabCapture extends AudioWorkletProcessor {
  constructor(){
    super();
    this.part=new Float32Array(2048);this.at=0;this.done=false;
    this.port.onmessage=()=>{
      if(this.at)this.port.postMessage(this.part.slice(0,this.at));
      this.done=true;this.port.postMessage('end');
    };
  }
  process(inputs){
    if(this.done)return false;
    const x=inputs[0]?.[0];
    if(x)for(let i=0;i<x.length;i++){
      this.part[this.at++]=x[i];
      if(this.at===this.part.length){this.port.postMessage(this.part,[this.part.buffer]);this.part=new Float32Array(2048);this.at=0;}
    }
    return true;
  }
}
registerProcessor('lab-capture',LabCapture);
