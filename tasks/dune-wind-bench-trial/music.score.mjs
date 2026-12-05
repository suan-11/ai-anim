import {n,at} from '../../scripts/lib/music/compose.mjs';
export default { title:'针尖上的风', bpm:120, durationSec:17, effects:{reverb:0.38},tracks:[
  {instrument:'celesta',notes:[n(at(1,3),.26,'D5',74),n(at(2),.38,'A4',66),n(at(2,1),.2,'C5',70),
    n(at(2,1.5),.58,'E5',81),n(at(2,3),.46,'D5',68),n(at(5,2),.5,'A4',51),n(at(6),.75,'D5',47)]},
  {instrument:'pizzicato',notes:[n(at(1,3),.4,'D3',66),n(at(2,1),.3,'G3',58),n(at(2,3),.4,'A3',60),
    n(at(3),.24,'D3',64),n(at(3,1.5),.22,'A3',52),n(at(3,3),.22,'D4',50),n(at(5,2),.55,'D3',49)]},
]};
