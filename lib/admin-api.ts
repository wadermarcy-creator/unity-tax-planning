import "server-only";
import {createClient} from "@supabase/supabase-js";
import {NextResponse} from "next/server";
export async function requireAdmin(request:Request):Promise<NextResponse|null>{
 const token=request.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
 if(!token)return NextResponse.json({error:"Unauthorized"},{status:401});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)return NextResponse.json({error:"Unavailable"},{status:503});
 try{
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await client.auth.getUser(token);
 if(error||!data.user)return NextResponse.json({error:"Unauthorized"},{status:401});
 if(data.user.id!=="0781a63f-69ff-435b-9b82-3df205cd4662")return NextResponse.json({error:"Forbidden"},{status:403});
 const {data: assurance,error: assuranceError}=await client.auth.mfa.getAuthenticatorAssuranceLevel(token);
 if(assuranceError||assurance?.currentLevel!=="aal2")return NextResponse.json({error:"MFA verification required"},{status:403});
 return null;
 }catch{return NextResponse.json({error:"Unavailable"},{status:503});}
}
