// IQ2 transfer framing adapted from the owner's vex-iq-mcp/public/bluetooth.js.
  const encoder=new TextEncoder();
  function crc16(bytes){let crc=0;for(const byte of bytes){crc^=byte<<8;for(let bit=0;bit<8;bit++)crc=((crc<<1)^((crc&0x8000)?0x1021:0))&0xffff;}return crc;}
  function crc32(bytes){let crc=0;for(const byte of bytes){crc^=byte<<24;for(let bit=0;bit<8;bit++)crc=((crc<<1)^((crc&0x80000000)?0x04c11db7:0))>>>0;}return crc;}
  function packet(command,data=new Uint8Array()){
    if(data.length>32767)throw Error('Brain packet is too large.');
    const length=data.length<128?[data.length]:[0x80|(data.length>>8),data.length&255];
    const bytes=Uint8Array.from([0xc9,0x36,0xb8,0x47,0x56,command,...length,...data,0,0]);
    const crc=crc16(bytes.subarray(0,-2));bytes[bytes.length-2]=crc>>8;bytes[bytes.length-1]=crc&255;return bytes;
  }
  function responseLength(bytes){if(bytes.length<4)return null;if(bytes[0]!==0xaa||bytes[1]!==0x55||bytes[2]!==0x56)throw Error('Unexpected Brain response header.');if(bytes[3]&128)return bytes.length<5?null:5+((bytes[3]&127)<<8)+bytes[4];return 4+bytes[3];}
  function decode(bytes,command){
    if(responseLength(bytes)!==bytes.length||crc16(bytes)!==0)throw Error('Brain response failed its length or checksum check.');
    const offset=bytes[3]&128?5:4;if(bytes[offset]!==command)throw Error('Unexpected Brain command response.');
    const ack=bytes[offset+1];if(ack!==0x76)throw Object.assign(new Error(`Brain rejected command 0x${command.toString(16)} (0x${ack.toString(16)}).`),{code:'brain/command-rejected',command,ack});
    return bytes.subarray(offset+2,-2);
  }
  function named(vid,option,name){const data=new Uint8Array(26);data.set([vid,option]);data.set(encoder.encode(name).subarray(0,23),2);return data;}
  function initialize(name,bytes,address,ext=0){
    const data=new Uint8Array(52),view=new DataView(data.buffer);data.set([1,1,1,1]);view.setUint32(4,bytes.length,true);view.setUint32(8,address,true);view.setUint32(12,crc32(bytes),true);
    data.set(encoder.encode(name.split('.').pop()).subarray(0,3),16);data[19]=ext;view.setUint32(20,Math.floor(Date.now()/1000)-946684800,true);view.setUint32(24,1,true);data.set(encoder.encode(name).subarray(0,23),28);return data;
  }

export {packet,decode,responseLength,crc16,crc32,initialize,named}
export async function transferBrainTest(request,slot,bytes,onProgress=()=>{}){
 if(!Number.isInteger(slot)||slot<1||slot>8)throw new Error('Choose a program slot from 1 to 8.')
 if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>2*1024*1024)throw new Error('Invalid test program.')
 const save=async(name,data,address)=>{
  const reply=await request(0x11,initialize(name,data,address));if(reply.length<2)throw new Error('Missing transfer acknowledgement.')
  const offered=new DataView(reply.buffer,reply.byteOffset,reply.byteLength).getUint16(0,true),size=Math.floor(Math.min(offered,128)/4)*4
  if(size<4)throw new Error('Invalid transfer size.')
  for(let offset=0;offset<data.length;offset+=size){const chunk=data.subarray(offset,offset+size),payload=new Uint8Array(4+Math.ceil(chunk.length/4)*4);new DataView(payload.buffer).setUint32(0,address+offset,true);payload.set(chunk,4);await request(0x13,payload);if(name.endsWith('.bin'))onProgress(Math.round(Math.min(data.length,offset+chunk.length)/data.length*100))}
  await request(0x12,Uint8Array.of(3)) // Save without starting.
 }
 // These are the only program files written. No firmware, settings or motor commands.
 const ini=encoder.encode(`[project]\nversion = "1"\nide = "Build Lab"\n[program]\nversion = "1"\nname = "Build Lab Test"\nslot = "${slot-1}"\nicon = "USER926x.bmp"\ndescription = "Screen-only connection test"\n[config]\n`)
 await request(0x18,named(1,128,'null')) // Stops the running program, after explicit confirmation.
 await save(`slot_${slot}.ini`,ini,0x03800000)
 await save(`slot_${slot}.bin`,bytes,0x03800000)
 await request(0x18,named(1,0,`slot_${slot}.bin`))
}
