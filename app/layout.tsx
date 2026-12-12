import type { Metadata } from 'next';
import './globals.css';
export const metadata:Metadata={title:'Taco Gato Cabra Queijo Pizza · Multiplayer',description:'Reúna a turma. Cinco palavras, uma mesa e reflexos rápidos. Jogue online com seus amigos.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="pt-BR" suppressHydrationWarning><head>
  <script dangerouslySetInnerHTML={{__html:`(function(){
    var theme;try{theme=localStorage.getItem('taco-theme')}catch{}
    document.documentElement.dataset.theme=theme==='dark'||theme==='light'?theme:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  })()`}}/>
 </head><body>{children}</body></html>}
