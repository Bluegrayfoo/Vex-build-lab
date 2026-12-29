import { CLASSROOM_TABS } from './classroomModel.js'
import {stripVRPath} from './vrState.js'
export const STUDIO_PATHS = { settings: '/settings', projects: '/build', store: '/store', admin: '/admin', gantt: '/gantt', organizations: '/orgs', work: '/work', notebook: '/notebook', classroom: '/classroom' }
const tabs = Object.fromEntries(Object.entries(STUDIO_PATHS).map(([tab, path]) => [path, tab]))
export function parseAppRoute(pathname, search = '') {
  const raw = stripVRPath(pathname).replace(/\/+$/, '') || '/'
  const testerMode = /^\/testers(?:\/|$)/.test(raw)
  const path = (testerMode ? raw.slice('/testers'.length) : raw) || '/'
  const result = (page, studioTab = 'projects', chatChannel = '') => ({ page, studioTab, chatChannel })
  const params=new URLSearchParams(search),projectId=params.get('id')||''
  if(path==='/signin'||path==='/login')return result('account')
  if(path==='/docs')return result('docs','docs')
  if(path==='/classroom'||path==='/orgs'||(!testerMode&&path==='/')||path.startsWith('/classroom/'))return {...result('classroom','classroom'),classroomId:projectId,classroomTab:CLASSROOM_TABS.includes(path.split('/')[2])?path.split('/')[2]:'chat',meetingId:params.get('meeting')||'',galleryProjectId:params.get('project')||''}
  if(projectId&&['/build','/electronics','/analysis','/simulator','/code'].includes(path))return {...result('workspace'),projectId,projectMode:path.slice(1),ownerUid:params.get('owner')||'',classroomContext:params.get('class')||''}
  if(path==='/store/whistles')return {...result('studio','store'),whistleShop:true}
  if(path==='/gallery'||path==='/gallery/project')return {...result('studio','gallery'),galleryProjectId:projectId}
  if (testerMode && path === '/') return result('testers-home', 'home')
  if (path === '/form/rate') return result('rate-form')
  if (path === '/changelog') return result('changelog')
  if (path === '/chat') return result('chat', 'organizations', new URLSearchParams(search).get('channel') || '')
  if (path === '/code') return result('code-studio', 'code')
  if (path === '/call') return result('start-meeting', 'call')
  if (path === '/whiteboard') return result('whiteboard', 'whiteboard')
  if (path === '/exomake') return result('exomake', 'exomake')
  if (tabs[path]) return result('studio', tabs[path])
  return result(testerMode ? 'testers-home' : 'home', testerMode ? 'home' : 'projects')
}
