import basebot from './elements/basebot.json' with {type:'json'}
import claw from './elements/claw.json' with {type:'json'}
import wheel from './elements/wheel-with-lock.json' with {type:'json'}
import catalog from './partsCatalog.js'
import {elementParts} from './buildElements.js'
export const coachTemplates=Object.fromEntries(Object.entries({basebot,claw,'wheel-with-lock':wheel}).map(([id,document])=>[id,elementParts(document,catalog)]))
