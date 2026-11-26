import {BuildLabHeader,StudioSidebar} from './BuildLabNavigation'

export default function WhistleShop({embedded=false,classroomId=''}){
 if(embedded)return <section aria-label='Whistle shop'><a className='gallery-back' href={classroomId?`/classroom/store?id=${encodeURIComponent(classroomId)}`:'/store'}>← Back to Store</a><h1>Whistle Shop</h1></section>
 return <main className="classroom cl-open">
  <BuildLabHeader title="WHISTLE SHOP" back={{href:'/store',label:'Back to Store'}}/>
  <div className="cl-workspace">
   <StudioSidebar active="store"/>
   <section className="cl-content cl-wide" aria-label="Whistle shop"/>
  </div>
 </main>
}
