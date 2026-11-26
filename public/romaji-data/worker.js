'use strict';
// kuromoji.js 0.1.2, Apache 2.0; IPA dictionary notices are included alongside it.
importScripts('kuromoji.js');
const dictionary = new Promise((resolve,reject) => {
  self.kuromoji.builder({dicPath:'dict/'}).build((error,tokenizer) => error?reject(error):resolve(tokenizer));
});
self.onmessage=async ({data})=>{
  try{
    const tokenizer=await dictionary;
    const tokens=data.lines.map(line=>tokenizer.tokenize(line.normalize('NFKC')).map(t=>
      [t.surface_form,t.reading && t.reading!=='*' ? t.reading : '',t.pos,t.basic_form&&t.basic_form!=='*'?t.basic_form:t.surface_form,t.conjugated_form||'',t.conjugated_type||'',t.pos_detail_1||'']
    ));
    self.postMessage({id:data.id,tokens});
  }catch{
    self.postMessage({id:data.id,error:true});
  }
};
