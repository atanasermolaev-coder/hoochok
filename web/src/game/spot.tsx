import React,{createContext,useContext} from "react";
import {paint} from "../components/ui";
/** Кусочек учебной страницы. В игре его можно нажать, и она скажет, уловка это или нет. */
export type Game={/** Чем закончилось нажатие: класс для подсветки. */mark:(id:string)=>string;/** Код уловки: от него зависит цвет. */code:(id:string)=>string|undefined;press:(id:string)=>void};
export const SpotContext=createContext<Game|null>(null);
export function S({id,className="",children}:{id:string;className?:string;children:React.ReactNode}){
 const game=useContext(SpotContext),all=["spot",className,game?.mark(id)].filter(Boolean).join(" ");
 // Вне игры, в примере на главной, это обычный текст: лишних остановок для клавиатуры нет.
 return game?<button type="button" data-spot={id} style={paint(game.code(id))} className={all} onClick={()=>game.press(id)}>{children}</button>:<span data-spot={id} className={all}>{children}</span>;
}
