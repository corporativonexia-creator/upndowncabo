// Run with Node 22+ (native TypeScript stripping): node --experimental-strip-types --test tests/storefront/related-similarity.test.mts
import {test} from "node:test";
import assert from "node:assert/strict";
import {scoreRelated,type SimilarityInput} from "../../src/lib/storefront/related-similarity.ts";
const base:SimilarityInput={name:"Driver PXG 0811 X Gen4 10.5° Regular",brand:"PXG",model:"0811 X Gen4",condition:"preowned",category:"Drivers",categoryId:"driver",price:4150,currency:"MXN",specifications:{hand:"Derecho",flex:"Regular",configuration:"10.5°"},image:false,stock:1,parentId:"pxg"};
const item=(changes:Partial<SimilarityInput>):SimilarityInput=>({...base,parentId:"other",model:"Other",...changes});
test("same category and positive stock are mandatory",()=>{
 assert.equal(scoreRelated(base,item({categoryId:"irons"})),null);
 assert.equal(scoreRelated(base,item({stock:0})),null);
 assert.equal(scoreRelated(base,item({price:0})),null);
});
test("matching driver beats same-brand incompatible configuration",()=>{
 const a=scoreRelated(base,item({brand:"TaylorMade",price:4250,specifications:{hand:"Right",flex:"R",configuration:"10.5°"}}))!;
 const b=scoreRelated(base,item({brand:"PXG",specifications:{hand:"Izquierdo",flex:"Stiff",configuration:"10.5°"}}))!;
 assert.equal(a.tier,0);assert.ok(b.tier>a.tier);assert.equal(a.relation,"Configuración similar");
});
test("10.5 loft and closer price improve ranking",()=>{
 const exact=scoreRelated(base,item({brand:"TaylorMade",price:4250}))!;
 const distant=scoreRelated(base,item({brand:"TaylorMade",price:4550,specifications:{hand:"Derecho",flex:"Regular",configuration:"9°"}}))!;
 assert.ok(exact.score>distant.score);
});
test("size and gender matter for apparel, unknown fields earn no matches",()=>{
 const shirt=item({category:"Ropa",categoryId:"apparel",specifications:{talla:"M",genero:"Hombre"}});
 assert.ok(scoreRelated(shirt,{...shirt,specifications:{size:"M",gender:"Men"}})!.tier<scoreRelated(shirt,{...shirt,specifications:{size:"XL",gender:"Women"}})!.tier);
 assert.ok(scoreRelated(shirt,{...shirt,specifications:{}})!.score<scoreRelated(shirt,shirt)!.score);
});
