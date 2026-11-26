// User-selected Competition additions. Aliases describe catalog spelling only;
// unavailable models are reported instead of substituted with a different part.
export const competitionRequests=`24x pitch rope
3x4 plate
3x6 plate
3x10 plate
3x16 plate
2x4 wedge beam
3x5 wedge beam
3x12 girder plate
7x9x11 truss plate
4x3 1x offset trapezoid beam
3x3 right angle beam
6x2x2 tee beam
2x wide 3x3 60 degree angle beam
2x2 45 degree angle beam
2x2 30 degree angle beam
2x3 delta tee beam
2x6x2 30 degree jogged beam
2x4x2 double 60 degree beam
3x3 wye lock beam
2x1 left corner beam
2x1 right corner beam
1x1 left corner beam
1x1 right corner beam
2x2 left corner beam
2x2 right corner beam
2x1 extended left corner beam
2x1 extended right corner beam
2x2 extended left corner beam
2x2 extended right corner beam
3x pitch capped plastic shaft
5x pitch capped plastic shaft
2x pitch plastic motor shaft
3x pitch plastic motor shaft
4x pitch plastic motor shaft
200mm travel omni-directional wheel
tank tread
60 tooth gear
12T hybrid gear
24T hybrid gear
36T hybrid gear
worm gear
1x6 continuous linear motion rack gear
cam follower
small 2x pitch drop cam
large 1x pitch drop cam
1x pitch linear motion bracket
2x pitch linear motion bracket
1x6 linear motion beam
1x8 linear motion beam
2x wide 32.2mm diameter hub
2x wide 3.5x pitch diameter balloon tire
200mm omni-directional wheel
small rubber intake belt
large rubber intake belt
8x pitch standoff
straight standoff connector
45 degree standoff connector
truss standoff connector
1x wide 1x2 corner connector
double 1x wide 2x1 corner connector
double 2x wide 1x2 offset corner connector
quad 2x wide 2x2 corner connector
triple 1x wide 1x1 corner connector
1x2 left chasis corner connector
1x2 right chasis corner connector
2x wide 1x3 offset corner connector
2x wide 30 degree left 1x2 corner connector
2x wide 30 degree right 1x2 corner connector
12x pitch rope
48x pitch rope
2x12 plastic PET sheet
6x12 plastic PET sheet
6x6 plastic PET sheet
weak 2x pitch shock absorber
strong 2x pitch shock absorber
12x pitch shaft
0x1 sheet pin
2x30mm square silicone band
2x wide spool
16 tooth ratchet
ball pin bushing
short low-profile pawl
5x pitch idler pulley
3-4-5 diagonal offset truss beam
1x4 single-ended socket beam
1x3 ball socket linkage
1x4 ball socket linkage`.split('\n')

export const competitionAliases={
 '3x5 wedge beam':['3x5 Wedge Plate'],
 '3x12 girder plate':['3x12 Girder Plate; 2x8 2x Offset Trapezoid'],
 '7x9x11 truss plate':['7x9x11 (6-8-10 Triangle) Truss Plate'],
 '4x3 1x offset trapezoid beam':['3x4 1x Offset Trapezoid Plate'],
 '2x2 45 degree angle beam':['2x2 45 Degree Beam'],
 '2x2 30 degree angle beam':['2x2 30 Degree Beam'],
 'tank tread':['Tank Tread, Attachment Link'],
 '12T hybrid gear':['12 Tooth Hybrid Gear'],
 '24T hybrid gear':['24 Tooth Hybrid Gear'],
 '36T hybrid gear':['36 Tooth Hybrid Gear'],
 '1x pitch linear motion bracket':['1x Pitch Linear Motion Bracket (Snap)'],
 '2x pitch linear motion bracket':['2x Pitch Linear Motion Bracket (Side Mount)'],
 '2x wide 3.5x pitch diameter balloon tire':['2x Wide, 3.5x Pitch Diameter Balloon Tire (Chevron Offroad Tread)','2x Wide, 3.5x Pitch Diameter Balloon Tire (Trapezoid Offroad Tread)'],
 '1x2 left chasis corner connector':['1x2 Left Chassis Corner Connector'],
 '1x2 right chasis corner connector':['1x2 Right Chassis Corner Connector'],
 '2x12 plastic PET sheet':['2x12 Plastic Sheet'],
 '6x12 plastic PET sheet':['6x12 Plastic Sheet'],
 '6x6 plastic PET sheet':['6x6 Plastic Sheet'],
 'weak 2x pitch shock absorber':['2x Pitch Shock Absorber (Weak)'],
 'strong 2x pitch shock absorber':['2x Pitch Shock Absorber (Strong)'],
 '2x30mm square silicone band':['2x30 mm Square Silicone Belt'],
 '3-4-5 diagonal offset truss beam':['1x6 (3-4-5 Triangle) Diagonal Offset Truss Beam'],
 '1x4 single-ended socket beam':['1x4 Single-Ended Ball Socket Beam'],
}
const normalize=name=>String(name).toLowerCase().replaceAll('×','x').replace(/\.(?=\d)/g,'decimal').replace(/[^a-z0-9]/g,'')
export function competitionMatches(parts){
 return competitionRequests.map(request=>({request,parts:parts.filter(p=>[request,...(competitionAliases[request]??[])].some(name=>normalize(name)===normalize(p.name)))}))
}
