"use server"
import { getIronSession } from "iron-session";
import { sessionOptions, SessionData, defaultSession } from "./lib";
import { cookies } from "next/headers";
import prisma from "./lib/prisma";
import { parseWithZod } from "@conform-to/zod/v4";
import { categorySchema, clientesSchema, gastosSchema, loginSchema, orderSchema, productSchema, proveedoresSchema, sucursalSchema, userSchema, userSchemaWithoutPass } from "./lib/zodSchemas";
import { notFound, redirect } from "next/navigation";
import bcrypt from "bcryptjs";


const saltRounds = 12;

async function hashPassword(password:string){
    return await bcrypt.hash(password, saltRounds);
}

async function verifyPassword(password:string, hash:string){
    return await bcrypt.compare(password, hash);
}





//------------------------------------User Actions -------------------------------------
export async function createUser(prevState: unknown, formData:FormData){

    const session = await getSesion();

    if(session.role !== "admin"){
        redirect("/")
    }

    const submission = parseWithZod(formData,{
        schema:userSchema
    });

    if(submission.status !== "success"){
        return submission.reply();
    }

    const hashedPassword = await hashPassword(submission.value.password);

    if(submission.value.location == "null"){
        submission.value.location = ""
    }

    await prisma.user.create({
        data:{
            username:submission.value.username,
            password:hashedPassword,
            firstName:submission.value.firstname,
            lastName:submission.value.lastname || null,
            img:submission.value.img || null,
            role:submission.value.role,
            location:submission.value.location || null,
        }
    })

    await createLog(session.userId as string, `Creo un nuevo Usuario ${submission.value.username}`);

    redirect("/usuarios?action=created&entity=usuario");
}

export async function editUser(prevState: any, formData:FormData){

    const session = await getSesion();

    if(session.role !== "admin"){
        redirect("/")
    }

    const submission = parseWithZod(formData, {schema:userSchemaWithoutPass});
    if(submission.status !== "success"){
        return submission.reply();
    }

    const userid = formData.get("id") as string;
      if(submission.value.location == "null"){
        submission.value.location = ""
    }

    await prisma.user.update({
        where:{
            id:userid,
        },
        data:{
            username:submission.value.username,
            firstName:submission.value.firstname,
            lastName:submission.value.lastname || null,
            img:submission.value.img || null,
            role:submission.value.role,
            location:submission.value.location || null,
        }
    })

    await createLog(session.userId as string, `Edito los datos del Usuario ${submission.value.username}`);

    redirect("/usuarios?action=updated&entity=usuario");
}

export async function DeleteUser(formData:FormData){

    const session = await getSesion();

    if(session.role !== "admin"){
        redirect("/")
    }

    const userid = formData.get("id") as string;

    await prisma.user.update({
        where:{
            id:userid,
        },
        data:{
            isDeleted:true,
        }
    })
    await createLog(session.userId as string, `Elimino el Usuario ${formData.get("username")}`);

    redirect("/usuarios?action=deleted&entity=usuario");
}

export async function changePassword(formData:FormData){

    const session = await getSesion();
    const newPass = formData.get("pass") as string;
    if(session.role !== "admin"){
        redirect("/")
    }

    

    const userid = formData.get("id") as string;

    const hashedPassword = await hashPassword(newPass);

    await prisma.user.update({
        where:{
            id:userid,
        },
        data:{
            password:hashedPassword,
        }
    })
    await createLog(session.userId as string, `Cambio la contraseña del Usuario ${formData.get("username")}`);

    redirect("/usuarios");
}


export async function login(prevState: unknown, formData:FormData){

    const session = await getSesion();

    const submission = parseWithZod(formData,{
        schema:loginSchema
    });

    if(submission.status !== "success"){
        return submission.reply();
    }

    // check if user exists
    const user = await prisma.user.findFirst({
        where:{
            username:submission.value.username,
            isDeleted:false
        }
    })

    if(!user ){
        return submission.reply({
            formErrors:["Usuario o contraseña incorrectos"],
        });
    }

    const dummyHash = "$2a$12$9bbYvWc5LspT9BlWv9nUMOjT3CM4fRUTh/ZPQq7EwDbQ7qv5d32ZK"; // hash of "dummy"

    // Pick real hash if user exists, otherwise dummy
    const hashToCheck = user?.password ?? dummyHash;

    const verification = await verifyPassword(submission.value.password, hashToCheck);

    if(!verification ){
        return submission.reply({
            formErrors:["Usuario o contraseña incorrectos"],
        });
    }

    await createLog(user.id, "Inicio Session");

    session.userId = user.id;
    session.userName = user.username;
    session.firstName = user.firstName;
    session.role = user.role;
    session.location = user.location || "",
    session.img = user.img || "";
    session.isLoggedIn = true;
    

    await session.save();

    redirect("/");
}

export async function logout(){
    const session = await getSesion();
    await createLog(session.userId as string, "Cerro Session");
    session.destroy();
    
    redirect("/login");
}

//------------------------------------log Actions -------------------------------------
async function createLog(userId:string, action:string){
    await prisma.log.create({
        data:{
            userId:userId,
            action:action,
        },
    })
}


//------------------------------------Category Actions -------------------------------------
export async function createCategory(prevState: unknown, formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user") {
    redirect("/");
    }


    const submission = parseWithZod(formData,{
        schema:categorySchema
    });

    if(submission.status !== "success"){
        return submission.reply();
    }


    await prisma.category.create({
        data:{
            name:submission.value.name,
            description:submission.value.description || "",
        }
    })

    await createLog(session.userId as string, `Creo una nueva Categoria ${submission.value.name}`);

    redirect("/inventario?action=created&entity=category");
}


export async function editCategory(prevState: any, formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user") {
    redirect("/");
    }

    const submission = parseWithZod(formData, {schema:categorySchema});
    if(submission.status !== "success"){
        return submission.reply();
    }

    const id = formData.get("id") as string;

    await prisma.category.update({
        where:{
            id:id,
        },
        data:{
            name:submission.value.name,
            description:submission.value.description || "",
        }
    })

    await createLog(session.userId as string, `Edito los datos de la Categoria ${submission.value.name}`);

    redirect("/inventario?action=updated&entity=categoria");
}

export async function DeleteCategory(formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user") {
    redirect("/");
    }

    const id = formData.get("id") as string;

    await prisma.category.update({
        where:{
            id:id,
        },
        data:{
            isDeleted:true,
        }
    })
    await createLog(session.userId as string, `Elimino la Categoria ${formData.get("name")}`);

    redirect("/inventario?action=deleted&entity=categoria");
}

//------------------------------------Product Actions -------------------------------------
export async function createProduct(prevState: unknown, formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user") {
    redirect("/");
    }

    const submission = parseWithZod(formData,{
        schema:productSchema
    });

    if(submission.status !== "success"){
        return submission.reply();
    }

    const compatibility = JSON.parse(formData.get("compatibility") as string);
    
    const imagesArray = submission.value.images.flatMap((urlString) => 
    urlString.split(",").map((url) => url.trim()))
    

    await prisma.product.create({
        data:{
            name:submission.value.name,
            barcode:submission.value.barcode,
            categoryId:submission.value.categoryId,
            compatibility:compatibility,
            images:imagesArray,
            brand:submission.value.brand,
            location:submission.value.location,
            notes:submission.value.notes,
            variant:submission.value.variant || "",
            stock:submission.value.stock,
            alertammount:submission.value.alertammount,
            sellprice:submission.value.sellprice,
            buyprice:submission.value.buyprice,
        }
    })

    await createLog(session.userId as string, `Creo una nuevo Producto ${submission.value.name}`);

    redirect("/inventario?action=created&entity=producto");
}

export async function editProduct(prevState: any, formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user" && session.role !== "supervisor") {
    redirect("/");
    }

    const submission = parseWithZod(formData, {schema:productSchema});
    if(submission.status !== "success"){
        return submission.reply();
    }

    const id = formData.get("id") as string;

    const compatibility = JSON.parse(formData.get("compatibility") as string);
    const imagesArray = submission.value.images.flatMap((urlString) => 
    urlString.split(",").map((url) => url.trim()))

    await prisma.product.update({
        where:{
            id:id,
        },
        data:{
            name:submission.value.name,
            barcode:submission.value.barcode,
            categoryId:submission.value.categoryId,
            compatibility:compatibility,
            images:imagesArray,
            brand:submission.value.brand,
            location:submission.value.location,
            notes:submission.value.notes,
            variant:submission.value.variant || "",
            stock:submission.value.stock,
            alertammount:submission.value.alertammount,
            sellprice:submission.value.sellprice,
            buyprice:submission.value.buyprice,
        }
    })

    await createLog(session.userId as string, `Edito los datos del Producto ${submission.value.name}`);

    redirect("/inventario?action=updated&entity=producto");
}

export async function DeleteProduct(formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user") {
    redirect("/");
    }

    const id = formData.get("id") as string;

    await prisma.product.update({
        where:{
            id:id,
        },
        data:{
            isDeleted:true,
        }
    })
    await createLog(session.userId as string, `Elimino la Categoria ${formData.get("name")}`);

    redirect("/inventario?action=deleted&entity=producto");
}

export async function AddStock(formData: FormData) {

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user" && session.role !== "supervisor") {
    redirect("/");
    }

    const id = formData.get("id") as string;
    const amount = parseInt(formData.get("amount") as string);

    const product = await prisma.product.update({
        where: {
            id: id
        },
        data: {
            stock: {
                increment: amount
            }
        }
    })

    await createLog(session.userId as string, `Agrego mas stock al Producto ${product.name}`);

    redirect("/inventario?action=updated&entity=producto");

} 

export async function TranferStock(formData: FormData){
    
    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user" && session.role !== "supervisor") {
    redirect("/");
    }
    const id = formData.get("id") as string;
    const amount = parseInt(formData.get("amount") as string);
    const destinyId = formData.get("destiny") as string;

    //remove stock from origin
    const origin = await prisma.product.update({
        where:{
            id:id
        },
        data:{
            stock:{
                decrement:amount
            }
        }
    })

    //add stock to the destiny
    const destiny = await prisma.product.update({
        where:{
            id:destinyId
        },
        data:{
            stock:{
                increment: amount
            }
        }
    })

    await createLog(session.userId as string, `Tranpaso stock del Producto ${origin.name} desde ${origin.location} a ${destiny.location}`);

    redirect("/inventario?action=updated&entity=producto");
}

export async function copyProduct(formData: FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user" && session.role !== "supervisor") {
    redirect("/");
    }

    const id = formData.get("productId") as string;
    const sucursal = formData.get("sucursalId") as string;

    const product = await prisma.product.findUnique({
        where:{
            id:id
        }
    })

    const newProduct = await prisma.product.create({
        data:{
            name:product?.name as string,
            barcode:product?.barcode as string,
            categoryId:product?.categoryId as string,
            compatibility:product?.compatibility,
            images:product?.images,
            brand:product?.brand as string,
            location:sucursal,
            notes:product?.notes,
            variant:product?.variant || "",
            stock:0,
            alertammount:product?.alertammount as number,
            sellprice:product?.sellprice as number,
            buyprice:product?.buyprice as number,
        }
    })


    await createLog(session.userId as string, `Creo una nuevo Producto ${product?.name}`);
    return redirect("/inventario?action=created&entity=producto");
}


//------------------------------------Sucursal Actions -------------------------------------

export async function createSucursal(prevState: unknown, formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user") {
    redirect("/");
    }

    const submission = parseWithZod(formData,{
        schema:sucursalSchema
    });

    if(submission.status !== "success"){
        return submission.reply();
    }


    await prisma.sucursales.create({
        data:{
            name:submission.value.name,
            description:submission.value.description || "",
            use:submission.value.use,
        }
    })

    await createLog(session.userId as string, `Creo una nueva Sucursal ${submission.value.name}`);

    redirect("/sucursales?action=created&entity=surcursal");
}


export async function editSucursal(prevState: any, formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user") {
    redirect("/");
    }

    const submission = parseWithZod(formData, {schema:sucursalSchema});
    if(submission.status !== "success"){
        return submission.reply();
    }

    const id = formData.get("id") as string;

    await prisma.sucursales.update({
        where:{
            id:id,
        },
        data:{
            name:submission.value.name,
            description:submission.value.description || "",
            use:submission.value.use,
        }
    })

    await createLog(session.userId as string, `Edito los datos de la Sucursal ${submission.value.name}`);

    redirect("/sucursales?action=updated&entity=sucursal");
}

export async function DeleteSucursal(formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user") {
    redirect("/");
    }

    const id = formData.get("id") as string;

    await prisma.sucursales.update({
        where:{
            id:id,
        },
        data:{
            isDeleted:true,
        }
    })
    await createLog(session.userId as string, `Elimino la Sucursal ${formData.get("name")}`);

    redirect("/sucursales?action=deleted&entity=sucursal");
}


//------------------------------------Proveedores Actions -------------------------------------

export async function createProveedor(prevState: unknown, formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user") {
    redirect("/");
    }

    const submission = parseWithZod(formData,{
        schema:proveedoresSchema
    });

    if(submission.status !== "success"){
        return submission.reply();
    }


    await prisma.proveedores.create({
        data:{
            companyName:submission.value.companyName,
            companyPhone:submission.value.companyPhone || "",
            companyEmail:submission.value.companyEmail || "",
            contactName: submission.value.contactName,
            contactPhone: submission.value.contactPhone || "",
            contactEmail: submission.value.contactEmail || "",
        }
    })

    await createLog(session.userId as string, `Creo una nueva Sucursal ${submission.value.companyName}`);

    redirect("/proveedores?action=created&entity=proveedor");
}


export async function editProveedor(prevState: any, formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user") {
    redirect("/");
    }

    const submission = parseWithZod(formData, {schema:proveedoresSchema});
    if(submission.status !== "success"){
        return submission.reply();
    }

    const id = formData.get("id") as string;

    await prisma.proveedores.update({
        where:{
            id:id,
        },
        data:{
            companyName:submission.value.companyName,
            companyPhone:submission.value.companyPhone || "",
            companyEmail:submission.value.companyEmail || "",
            contactName: submission.value.contactName,
            contactPhone: submission.value.contactPhone || "",
            contactEmail: submission.value.contactEmail || "",
        }
    })

    await createLog(session.userId as string, `Edito los datos de la Sucursal ${submission.value.companyName}`);

    redirect("/proveedores?action=updated&entity=Proveedor");
}

export async function DeleteProveedor(formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "user") {
    redirect("/");
    }

    const id = formData.get("id") as string;

    await prisma.proveedores.update({
        where:{
            id:id,
        },
        data:{
            isDeleted:true,
        }
    })
    await createLog(session.userId as string, `Elimino la Proveedor ${formData.get("name")}`);

    redirect("/proveedores?action=deleted&entity=proveedor");
}

//------------------------------------Gastos Actions -------------------------------------

export async function createGasto(prevState: unknown, formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin") {
    redirect("/");
    }

    const submission = parseWithZod(formData,{
        schema:gastosSchema
    });

    if(submission.status !== "success"){
        return submission.reply();
    }


    await prisma.gastos.create({
        data:{
            name:submission.value.name,
            amount:submission.value.amount,
        }
    })

    await createLog(session.userId as string, `Agrego un nuevo Gasto`);

    redirect("/gastos?action=created&entity=gasto");
}

export async function editGasto(prevState: any, formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin") {
    redirect("/");
    }

    const submission = parseWithZod(formData, {schema:gastosSchema});
    if(submission.status !== "success"){
        return submission.reply();
    }

    const id = formData.get("id") as string;

    await prisma.gastos.update({
        where:{
            id:id,
        },
        data:{
            name:submission.value.name,
            amount:submission.value.amount,
        }
    })

    await createLog(session.userId as string, `Edito los datos del gasto `);

    redirect("/gastos?action=updated&entity=Gasto");
}

export async function DeleteGasto(formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin") {
    redirect("/");
    }

    const id = formData.get("id") as string;

    await prisma.gastos.update({
        where:{
            id:id,
        },
        data:{
            isDeleted:true,
        }
    })
    await createLog(session.userId as string, `Elimino un Gasto `);

    redirect("/gastos?action=deleted&entity=gasto");
}

//------------------------------------Order Actions - esta seccion tiene comentarios ya que cada acciones hace multiples mas acciones -------------------------------------

export async function createOrder(prevState: unknown, formData: FormData) {
    const session = await getSesion();

    if (!session) {
        redirect("/");
    }

    const submission = parseWithZod(formData, { schema: orderSchema });

    if (submission.status !== "success") {
        return {
            ...submission,
            error: submission.error ?? undefined,
        };
    }

    const {
        nickname,
        status,
        items,
        paymentmethod,
        location,
        userId,
    } = submission.value;

    const remainingDebt = getNumber(formData.get("remainingDebt"));
    const payReceived = getNumber(formData.get("pay_received"));
    const change = getNumber(formData.get("change"));
    const DEFAULT_CLIENT_ID = "e6311709-fedd-486d-bb45-9679e027403a";

    const clienteID = formData.get("clientID")?.toString().trim() || DEFAULT_CLIENT_ID;
    const descuento = Number(formData.get("descuento")) || 0;

    // =====================================================
    // CALCULATIONS
    // =====================================================

    const total = items.reduce(
        (sum, item) => sum + item.quantity * item.priceAtSale,
        0
    );

    const realtotal = total * (1 - descuento / 100);

    // Only registered products have a productId
    const productIds = items
        .map((item) => item.productId)
        .filter((id): id is string => id !== null);

    // =====================================================
    // FETCH REGISTERED PRODUCTS
    // =====================================================

    const products = await prisma.product.findMany({
        where: { id: { in: productIds } },
        select: {
            id: true,
            buyprice: true,
            stock: true,
            name: true,
            alertammount: true,
        },
    });

    // =====================================================
    // STOCK VALIDATION
    // =====================================================

    const stockErrors: string[] = [];

    for (const item of items) {
        // Custom product/service - no stock validation
        if (!item.productId) {
            continue;
        }

        const product = products.find(
            (p) => p.id === item.productId
        );

        if (!product) {
            stockErrors.push(
                `Producto ${item.productId} no encontrado.`
            );
            continue;
        }

        if (item.quantity > product.stock) {
            stockErrors.push(
                `Cantidad (${item.quantity}) excede stock (${product.stock}) para ${product.name}`
            );
        }
    }

    if (stockErrors.length > 0) {
        redirect("/ordenes?error=Stock insuficiente en uno o más productos");
    }

    // =====================================================
    // INTERNAL COST
    // =====================================================

    const orderPrice = items.reduce((sum, item) => {
        if (!item.productId) {
            return sum;
        }

        const product = products.find(
            (p) => p.id === item.productId
        );

        const buyPrice = product?.buyprice || 0;

        return sum + item.quantity * buyPrice;
    }, 0);

    // =====================================================
    // CREATE ORDER
    // =====================================================

    const order = await prisma.order.create({
        data: {
            nickname,
            status,
            paymentmethod: paymentmethod || null,
            location: location || null,

            debt: remainingDebt,
            pay_debt: payReceived,
            pay_received: payReceived,
            last_payment: payReceived,
            change,
            descuento,
            clienteID,
            userID: userId,

            total,
            realTotal: realtotal,
            orderPrice,

            ...(status === "completada" && {
                sellDate: new Date(),
            }),

            items: {
                create: items.map((item) => ({
                    productId: item.productId,
                    description: item.description,
                    quantity: item.quantity,
                    priceAtSale: item.priceAtSale,
                })),
            },
        },
    });

    // =====================================================
    // STOCK UPDATE
    // =====================================================

    let updatedProducts: {
        id: string;
        stock: number;
        alertammount: number;
        name: string;
    }[] = [];

    const shouldAffectStock =
        status === "activo" || status === "completada";

    if (shouldAffectStock) {
        const registeredItems = items.filter(
            (item) => item.productId !== null
        );

        updatedProducts = await Promise.all(
            registeredItems.map((item) =>
                prisma.product.update({
                    where: {
                        id: item.productId!,
                    },
                    data: {
                        stock: {
                            decrement: item.quantity,
                        },
                    },
                    select: {
                        id: true,
                        stock: true,
                        alertammount: true,
                        name: true,
                    },
                })
            )
        );
    }

    // =====================================================
    // LOW STOCK ALERT
    // =====================================================

    const lowStock = updatedProducts.filter(
        (p) => p.stock <= p.alertammount
    );

    if (lowStock.length > 0) {
        const productNames = lowStock
            .map((p) => p.name)
            .join(", ");

        await createNotification(
            `Stock bajo en los productos: ${productNames}`
        );
    }

    // =====================================================
    // LOG
    // =====================================================

    await createLog(
        session.userId as string,
        `Creo una Orden para ${nickname}`
    );

    // =====================================================
    // REDIRECT
    // =====================================================

    if (order.status === "completada") {
        redirect(
            `/print-receipt/${order.id}?action=created&entity=orden`
        );
    }

    redirect("/ordenes?action=created&entity=orden");
}

export async function editOrder(prevState: any, formData: FormData) {
    const session = await getSesion();
  
    if (!session) {
      redirect("/");
    }
  
    const id = formData.get("id") as string;
  
    const submission = parseWithZod(formData, { schema: orderSchema });
  
    if (submission.status !== "success") {
      console.log(submission.error);
      return submission;
    }
  
    const { nickname, status, items, paymentmethod, location, userId } = submission.value;
  
    const debt = getNumber(formData.get("remainingDebt"));
    const payDebt = getNumber(formData.get("payDebt"));
    const payReceived = getNumber(formData.get("pay_received"));
    const change = getNumber(formData.get("change"));
    const clienteID = formData.get("clientID") as string;
    const descuento = Number(formData.get("descuento")) || 0;
  
    // Get existing order
    const existingOrder = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
  
    if (!existingOrder) {
      throw new Error("Order not found");
    }
  
    const total = items.reduce(
      (sum, item) => sum + item.quantity * item.priceAtSale,
      0
    );
  
    const realtotal = total * (1 - descuento / 100);
  
    // Only registered products need to be fetched
    const productIds = items
      .map(item => item.productId)
      .filter((id): id is string => id !== null);
  
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: {
        id: true,
        buyprice: true,
        stock: true,
        name: true,
        alertammount: true,
      },
    });
  
    // STOCK VALIDATION
    const stockErrors: string[] = [];
  
    for (const item of items) {
      // Custom product/service doesn't use stock
      if (!item.productId) continue;
  
      const product = products.find(p => p.id === item.productId);
  
      if (!product) {
        stockErrors.push(`Producto ${item.productId} no encontrado.`);
        continue;
      }
  
      if (item.quantity > product.stock) {
        stockErrors.push(
          `Cantidad (${item.quantity}) excede stock (${product.stock}) para ${product.name}`
        );
      }
    }
  
    if (stockErrors.length > 0) {
      redirect("/ordenes?error=Stock insuficiente");
    }
  
    // Calculate internal cost
    // Custom products/services have no internal product cost
    const orderPrice = items.reduce((sum, item) => {
      if (!item.productId) return sum;
  
      const product = products.find(p => p.id === item.productId);
      const buyPrice = product?.buyprice || 0;
  
      return sum + item.quantity * buyPrice;
    }, 0);
  
    // =====================================================
    // STOCK CONTROL LOGIC
    // =====================================================
  
    const wasAffectingStock =
      existingOrder.status === "activo" ||
      existingOrder.status === "completada";
  
    const willAffectStock =
      status === "activo" ||
      status === "completada";
  
    // Restore previous stock
    if (wasAffectingStock) {
      const previousRegisteredItems = existingOrder.items.filter(
        item => item.productId !== null
      );
  
      await Promise.all(
        previousRegisteredItems.map(item =>
          prisma.product.update({
            where: { id: item.productId! },
            data: {
              stock: {
                increment: item.quantity,
              },
            },
          })
        )
      );
    }
  
    // =====================================================
    // UPDATE ORDER
    // =====================================================
  
    const order = await prisma.order.update({
      where: { id },
      data: {
        nickname,
        status,
        paymentmethod: paymentmethod || null,
        location: location || null,
        debt,
        pay_debt: payDebt,
        last_payment: payReceived,
        change,
        descuento,
        clienteID,
        userID: userId,
        total,
        realTotal: realtotal,
        orderPrice,
        ...(status === "completada" && { sellDate: new Date() }),
  
        items: {
          deleteMany: {},
          create: items.map(item => ({
            productId: item.productId,
            description: item.description,
            quantity: item.quantity,
            priceAtSale: item.priceAtSale,
          })),
        },
      },
    });
  
    // =====================================================
    // APPLY NEW STOCK
    // =====================================================
  
    let updatedProducts: {
      id: string;
      stock: number;
      alertammount: number;
      name: string;
    }[] = [];
  
    if (willAffectStock) {
      const registeredItems = items.filter(
        item => item.productId !== null
      );
  
      updatedProducts = await Promise.all(
        registeredItems.map(item =>
          prisma.product.update({
            where: { id: item.productId! },
            data: {
              stock: {
                decrement: item.quantity,
              },
            },
            select: {
              id: true,
              stock: true,
              alertammount: true,
              name: true,
            },
          })
        )
      );
    }
  
    // =====================================================
    // LOW STOCK ALERT
    // =====================================================
  
    const lowStock = updatedProducts.filter(
      p => p.stock <= p.alertammount
    );
  
    if (lowStock.length > 0) {
      const productNames = lowStock.map(p => p.name).join(", ");
  
      await createNotification(
        `Stock bajo en: ${productNames}`
      );
    }
  
    // =====================================================
    // LOG
    // =====================================================
  
    await createLog(
      session.userId as string,
      `Actualizo la Orden para ${nickname}`
    );
  
    if (order.status === "completada") {
      redirect(
        `/print-receipt/${order.id}?action=updated&entity=orden`
      );
    }
  
    redirect("/ordenes?action=updated&entity=orden");
  }


export async function RefundOrder(formData:FormData){
     const session = await getSesion();

    if (!session) {
    redirect("/");
    }

    const orderId = formData.get("id") as string;

    const order = await prisma.order.findUnique({
        where:{id:orderId},
        select:{
            status:true,
            nickname:true,
            items:{
                select:{
                    productId:true,
                    quantity:true
                }
            }
        }
    })

    if(order?.status !== "completada"){
        redirect("/ordenes?error=La orden no fue completada, no es necesario hacer reembolso")
    }

    await prisma.order.update({
        where:{id:orderId},
        data:{status: "cancelado"}
    })

    const registeredItems = order.items.filter(
        (item) => item.productId !== null
    );

    await Promise.all(
        registeredItems.map((item)=>
             prisma.product.update({
                where:{id:item.productId!},
                data:{
                    stock:{
                        increment:item.quantity
                    }
                }
            })
        )
    )

    await createLog(session.userId as string, `Reembolso la Orden para ${order.nickname}`);

    redirect("/ordenes?action=updated&entity=orden");

}


export async function getOrderData(orderId: string) {
  return await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      nickname: true,
      total: true,
      realTotal:true,
      status: true,
      paymentmethod: true,
      location: true,
      debt:true,
      pay_debt:true,
      last_payment:true,
      change:true,
      descuento:true,
      cliente:{
        select:{
            nombre:true,
            codigo:true,
        },
      },
      userID: true,
      sellDate: true,
      user: {
        select: {
          firstName: true,
        },
      },
      items: {
        select: {
        productId:true,
          quantity: true,
          description:true,
          priceAtSale: true,
          product: {
            select: {
              name: true,
              sellprice: true,
            },
          },
        },
      },
    },
  });
}

//---------------------------------------- Notifications Actiions ------------------------------------------

async function createNotification(message:string){

    await prisma.notifications.create({
        data:{
            message:message
        }
    })
}

export async function MarkAsRead(formData:FormData){

    const id = formData.get("id") as string;
    await prisma.notifications.update({
        where:{
            id:id
        },
        data:{
            read:true
        }
    })
}

//---------------------------------------- Clients Actiions ------------------------------------------

export async function createClient(prevState: any, formData: FormData) {
    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "supervisor") {
        redirect("/");
    }

    const submission = parseWithZod(formData, {
        schema: clientesSchema
    });

    if (submission.status !== "success") {
        return submission.reply();
    }

    // Check if phone/code already exists
    const existingClient = await prisma.clientes.findFirst({
        where: {
            codigo: submission.value.codigo,
            isDeleted:false,

        }
    });

    if (existingClient) {
        return submission.reply({
            fieldErrors: {
                codigo: ["Este número ya está registrado."]
            }
        });
    }

    const cliente = await prisma.clientes.create({
        data: {
            nombre: submission.value.nombre,
            codigo: submission.value.codigo,
            descuento: submission.value.descuento,
            Razon: submission.value.razon || "",
        }
    });

    await createLog(
        session.userId as string,
        `Agrego al cliente ${cliente.nombre}`
    );

    redirect("/clientes?action=created&entity=cliente");
}

export async function editClient(prevState: unknown, formData: FormData){

    const session = await getSesion();

    if (session.role !== "admin" && session.role !== "supervisor") {
    redirect("/");
    }

    const submission = parseWithZod(formData,{
        schema:clientesSchema
    });

    if(submission.status !== "success"){
        return submission.reply();
    }

    const id = formData.get("id") as string;

    const cliente = await prisma.clientes.update({
        where:{
            id:id
        },
        data:{
            nombre:submission.value.nombre,
            codigo:submission.value.codigo,
            descuento:submission.value.descuento,
            Razon:submission.value.razon || "",
        }
    });

    await createLog(session.userId as string, `Actualizo al cliente ${cliente.nombre}`);

    redirect("/clientes?action=updated&entity=cliente");
}

export async function Deleteclient(formData:FormData){

    const session = await getSesion();

    if (session.role !== "admin") {
    redirect("/");
    }

    const id = formData.get("id") as string;

    await prisma.clientes.update({
        where:{
            id:id,
        },
        data:{
            isDeleted:true,
        }
    })
    await createLog(session.userId as string, `Elimino un cliente `);

    redirect("/clientes?action=deleted&entity=cliente");
}


//------------------------------- shift Acction -----------------------------

export async function hasShiftOpen() {
    const session = await getSesion();

    const userId = session.userId as string;

    const shift = await getShiftbyUser(userId);

    if (shift){
        // check if the shift is longer that 15hr
        const startTime = new Date(shift.startTime);
        const currentTime = new Date();
        const diffInMs = currentTime.getTime() - startTime.getTime();
        const limitHrs = 15 * 60 * 60 * 1000;

        if (diffInMs >= limitHrs) {
            session.shiftOpen = true;
            session.activeshift= shift.id;

            await session.save();
            redirect("/turno/warning")
        } else {
            session.shiftOpen = true;
            session.activeshift= shift.id;

            await session.save();
            redirect("/ordenes")
        }
        }
    }

export async function openShift(formData:FormData) {
    const userId = formData.get("userId") as string;
    const currentTime = new Date();

    const shift = await prisma.shift.create({
        data:{
            userID:userId,
            startTime: currentTime
        }
    })

    if (!shift) {
        console.log("Could not start shitf");
    }

    const session = await getSesion();

    session.shiftOpen = true;
    session.activeshift= shift.id;

    await session.save();

    redirect("/ordenes")

}

export async function closeShift() {
    const session = await getSesion();
    const shiftId = session.activeshift;
    const currentTime = new Date();

    await prisma.shift.update({
        where:{
            id:shiftId
        },
        data:{
            endTime:currentTime,
        }
    });

    session.activeshift = undefined;
    session.shiftOpen = false;

    await session.save();

    redirect("/turno/inicio")
}
export async function getShift(shiftId: string){
    
    const shift = await prisma.shift.findFirst({
        where:{
            id:shiftId,
        },
        select:{
            userID:true,
            startTime:true,
            endTime:true,
        }
    })

    if (!shift){
        return notFound();
    }

    return shift;
}

export async function getShiftbyUser(userId: string){
    
    const shift = await prisma.shift.findFirst({
        where:{
            userID:userId,
            endTime:null,
        },
        select:{
            id:true,
            userID:true,
            startTime:true,
            endTime:true,
        }
    })

    if (!shift){
        return null;
    }

    return shift;
}

// --------------Helper funtions-----------


export async function getSesion() {
    const cookieStore  = await cookies();

    const session = await getIronSession<SessionData>(cookieStore, sessionOptions)


    return session
}

export async function isLoggedIn(){
    const session = await getSesion();

    if(!session.isLoggedIn){
        session.isLoggedIn = defaultSession.isLoggedIn;
        redirect("/login");
    }
    return session;
}

    // Helper for safe numbers
    function getNumber(value: FormDataEntryValue | null) {
        const num = Number(value);
        return isNaN(num) ? 0 : num;
    }

