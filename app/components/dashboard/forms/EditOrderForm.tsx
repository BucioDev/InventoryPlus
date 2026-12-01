"use client"
import { createOrder, editOrder } from "@/app/actions";
import { SubmitButton } from "@/app/components/SubmitButtons";
import { BRAND_OPTIONS } from "@/app/constants/brand-options";
import { orderSchema } from "@/app/lib/zodSchemas";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SubmissionResult, useForm } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { ChevronLeft, ImageOffIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import AddCustomProductForm from "./AddCustomProduct";


function useDebounce<T>(value: T, delay: number): T {
    const [debouncedValue, setDebouncedValue] = useState(value);

    useEffect(() => {
        // Start a timer when value changes
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        // Clear the timer if value changes again before delay ends
        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);

    return debouncedValue;
}

type Category = {
    id: string;
    name: string;
    description: string;
    };

interface SessionInfo {
  location: string | null;
  role: string | null;
  userId: string;
}

interface EditOrderProps {
    data: {
        id: string;
        nickname: string;
        status: string;
        total: number;
        paymentmethod: string | null;
        location: string | null;
        debt: number | null;
        pay_debt: number | null;
        descuento: number | null;
        cliente: ClienteData | null;
        items: OrderItemData[];
    };
}

interface ClienteData {
    id: string;
    nombre: string;
    descuento: number;
    codigo: string;
}

interface OrderItemData {
    productId: string | null;
    description: string | null;
    quantity: number;
    priceAtSale: number;
    product: {
        name: string;
        images: string[];
    } | null;
}

    type Sucursal = {
    id: string;
    name: string;
  };

  type Cliente = {
    id: string;
    nombre: string;
    descuento: Number;
}
    
export default function EditOrderForm({data}: EditOrderProps){

    const [selectedProducts, setSelectedProducts] = useState<
  {  product: any | null; description: string; quantity: number; priceAtSale: number }[]
>([]);



    const [barcode, setBarcode] = useState("");
        const [location, setLocation] = useState(data.location || "");
        const [userId, setUserId] = useState("");
        const [name, setName] = useState("");
        const [compatibility, setCompatibility] = useState<string[]>([]);
        const [products, setProducts] = useState<any[]>([]);
        const [categories, setCategories] = useState<Category[]>([]);
        const [selectedCategory, setSelectedCategory] = useState("");
        const [subtotal, setSubtotal] = useState(0);

        const [paymentMethod, setPaymentMethod] = useState<string>(data.paymentmethod ?? "");
        const [changeAmount, setChangeAmount] = useState(0);
        const [cashReceived, setCashReceived] = useState<string>("");
        const [remainingDebt, setRemainingDebt] = useState(data.debt ?? data.total ?? 0);
        const [paidDebt, setPaidDebt] = useState(data.pay_debt ?? 0);

        const [nickname, setNickname] = useState(data.cliente?.nombre || data.nickname || "PUBLICO GENERAL");
        const [descuento, setDescuento] = useState(data.cliente?.descuento || data.descuento || 0);
        const [cliente, setCliente] = useState(data.cliente?.id || "");
        const [codigo, setCodigo] = useState(data.cliente?.codigo || "");

        const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);
        const [sucursales, setSucursales] = useState<Sucursal[]>([]);


        const [lastResult, action] = useActionState(editOrder, undefined);

        const [form, fields] = useForm({
                lastResult: lastResult as SubmissionResult | undefined,
                onValidate({ formData }) {
                    return parseWithZod(formData, { schema: orderSchema });
                },
                shouldValidate: "onBlur",
                shouldRevalidate: "onInput",
                });
    
        // Apply debounce to barcode and location
        const debouncedBarcode = useDebounce(barcode, 500);   // waits .5s after typing
        const debounceName = useDebounce(name, 500);
        const debouncedLocation = useDebounce(location, 500); 
        const debounceCliente = useDebounce(codigo, 500);
            //role and location
         useEffect(() => {
                         const fetchSession = async () => {
                             try {
                             const res = await fetch("/api/session", { cache: "no-store" });
                             const data = await res.json();
         
                             const sessionData: SessionInfo = {
                                 location: data.location ?? null,
                                 role: data.role ?? null,
                                 userId: data.userId ?? null,
                             };
         
                             setSessionInfo(sessionData);
                             setUserId(data.userId);
        
                             // ✅ Automatically select user's location if available
                             if (data.location) {
                                 setLocation(data.location);
                             }
                             } catch (err) {
                             console.error("Error fetching session:", err);
                             }
                         };
         
                         const fetchSucursales = async () => {
                             const res = await fetch("/api/sucursales");
                             const data: Sucursal[] = await res.json();
                             setSucursales(data);
                         };
         
                         fetchSession().then(fetchSucursales);
                         }, []);
    
        // Fetch products whenever filters change
        useEffect(() => {
            const fetchProducts = async () => {
                const params = new URLSearchParams();
                if (debouncedBarcode) params.append("barcode", debouncedBarcode);
                if (debounceName) params.append("name", debounceName);
                if (selectedCategory) params.append("categoryId", selectedCategory);
                if (debouncedLocation) params.append("location", debouncedLocation);
                compatibility.forEach(c => params.append("compatibility", c));
    
                const res = await fetch(`/api/productsearch?${params.toString()}`);
                const data = await res.json();
                setProducts(data);
            };
            fetchProducts();
        }, [debouncedBarcode, debounceName, debouncedLocation, compatibility, selectedCategory]);

        useEffect(() => {
            const fetchCategories = async () => {
                try {
                    const res = await fetch("/api/categorias");
                    if (!res.ok) throw new Error("No se pudieron obtener las categorías");
        
                    const data: Category[] = await res.json();
                    setCategories(data);
                } catch (err) {
                    console.error("Error fetching categories:", err);
                }
            };
        
            fetchCategories();
        }, []);

        useEffect(() => {
            if (data?.items?.length) {
                setSelectedProducts(
                    data.items.map(item => ({
                        product: item.product
                            ? {
                                id: item.productId,
                                name: item.product.name,
                                images: item.product.images ?? [],
                            }
                            : null,
                        description: item.description ?? item.product?.name ?? "",
                        quantity: item.quantity,
                        priceAtSale: item.priceAtSale,
                    }))
                );
            }
        }, [data.items]);

        // Fetch Client 
        useEffect(() => {
            const fetchCliente = async () => {
                const params = new URLSearchParams();
                if (debounceCliente) params.append("phone", debounceCliente);
                const res = await fetch(`/api/clientebyphone?${params.toString()}`);
                const data: Cliente | null = await res.json();
                if (data) {
                    setNickname(data.nombre);
                    setDescuento(Number(data.descuento));
                    setCliente(data.id)
                  } else {
                    setNickname("PUBLICO GENERAL");
                    setDescuento(0);
                    setCliente("");
                  }
              };
              fetchCliente();
            }, [debounceCliente]);

    
        // Add compatibility tag on Enter
        function handleCompatibilityAdd(e: React.KeyboardEvent<HTMLInputElement>) {
            if (e.key === "Enter") {
                e.preventDefault();
                const value = (e.target as HTMLInputElement).value.trim();
                if (value && !compatibility.includes(value)) {
                    setCompatibility(prev => [...prev, value]);
                }
                (e.target as HTMLInputElement).value = "";
            }
        }


        function calculateDiscountedSubtotal() {
            return selectedProducts.reduce((sum, item) => {
              const originalPrice = item.priceAtSale;
          
              const discountedPrice =
                originalPrice - (originalPrice * descuento) / 100;
          
              return sum + item.quantity * discountedPrice;
            }, 0);
          }

          function handlePayment() {
            const currentSubtotal = calculateDiscountedSubtotal();
            const received = parseFloat(cashReceived) || 0;
        
            // Amount already paid must be subtracted from the new order total
            const remainingToPay = Math.max(currentSubtotal - paidDebt, 0);
        
            let change = 0;
            let newPayment = 0;
        
            if (paymentMethod === "efectivo") {
                change = Math.max(received - remainingToPay, 0);
                newPayment = Math.min(received, remainingToPay);
            } else {
                newPayment = Math.min(received, remainingToPay);
            }
        
            const totalPaid = paidDebt + newPayment;
            const debt = Math.max(currentSubtotal - totalPaid, 0);
        
            setSubtotal(currentSubtotal);
            setPaidDebt(totalPaid);
            setChangeAmount(change);
            setRemainingDebt(debt);
        }

    return(
        <div className="mt-5 flex flex-col gap-6">
            <div className="flex items-start">
                <Button asChild>
                    <Link href="/ordenes">
                    <ChevronLeft />
                    </Link>
                </Button>
            </div>
            <Card >
                <form id={form.id} onSubmit={form.onSubmit} action={action}>
                <CardHeader>
                    <CardTitle>
                        Crear nueva Orden
                    </CardTitle>
                    <CardDescription>
                        Agregar los datos y productos de la orden
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col gap-6">
                         <input type="hidden" value={userId} name={fields.userId.name} id={fields.userId.id}/>
                        <div className="flex flex-col gap-3">
                            <Label>Nombre o Apodo del cliente </Label>
                            <Input  type="text"
                            name={fields.nickname.name}
                            id={fields.nickname.id}
                            value={nickname}
                            onChange={(e) => setNickname(e.target.value)}/>
                        </div>
                        <div className="flex flex-col gap-3">
                            <Label>Numero de Telefono Del cliente / Codigo </Label>
                            <Input  type="text" value={codigo}
                            onChange={(e) => setCodigo(e.target.value)}/>
                            <p className="text-red-500"></p>
                            <input type="hidden" value={cliente} id="clientID" name="clientID"/>
                        </div>
                        <div className="flex flex-col gap-3">
                            <Label> Estado de la orden </Label>
                            <p className="text-sm">Activa - order abierta pero aun no pagada</p>
                            <Select name={fields.status.name} key={fields.status.key} defaultValue={data.status}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Escoger una opcion"/>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="activo"> Activa</SelectItem>
                                    <SelectItem value="completada"> Completada</SelectItem>
                                    <SelectItem value="cancelado"> Cancelada</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div 
                                className="flex flex-col gap-3"
                                >
                                <Label>Sucursal</Label>
                                <Select
                                    value={location ?? ""}
                                    onValueChange={(value) => {
                                        // Guard against Radix empty emission
                                        if (value) setLocation(value);
                                    }}
                                    disabled={sessionInfo?.role === "vendor"}
                                    >
                                    <SelectTrigger>
                                        <SelectValue>
                                        {location || "Selecciona una Sucursal"}
                                        </SelectValue>
                                    </SelectTrigger>

                                    <SelectContent>
                                        {sucursales.map((sucursal) => (
                                        <SelectItem key={sucursal.id} value={sucursal.name}>
                                            {sucursal.name}
                                        </SelectItem>
                                        ))}
                                    </SelectContent>
                                    </Select>
                                    <input
                                        type="hidden"
                                        name={fields.location.name}
                                        value={location}
                                    />
                                    <p className="text-red-500">{fields.location.errors}</p>
                                </div>
                        <div className="flex flex-col gap-3">
                            <Label> Metodo de pago </Label>
                            <Select name={fields.paymentmethod.name} key={fields.paymentmethod.key} defaultValue={data.paymentmethod ?? ""} 
                            onValueChange={(value) => setPaymentMethod(value)}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Escoger una opcion"/>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="efectivo"> Efectivo</SelectItem>
                                    <SelectItem value="tarjeta">Tarjeta</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex flex-col gap-3">
                            {selectedProducts.length > 0 && (
                                <div className="mt-6">
                                    <Label>Productos agregados a la orden</Label>
                                    <Table>
                                    <TableHeader>
                                        <TableRow>
                                        <TableHead>Imagen</TableHead>
                                        <TableHead>Producto</TableHead>
                                        <TableHead>Cantidad</TableHead>
                                        <TableHead>Precio Unitario</TableHead>
                                        <TableHead>Total</TableHead>
                                        <TableHead>Acciones</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {selectedProducts.map((item, index) => (
                                            <TableRow key={`${item.product?.id ?? "custom"}-${index}`}>
                                            <TableCell>
                                                {item.product ? (
                                                <Image
                                                    alt="Imagen del producto"
                                                    src={item.product.images[0]}
                                                    width={64}
                                                    height={64}
                                                    className="rounded-md object-cover h-16 w-16"
                                                />
                                                ) : (
                                                <ImageOffIcon width={64} height={64} />
                                                )}
                                            </TableCell>

                                            <TableCell>{item.description}</TableCell>

                                            <TableCell>
                                                <Input
                                                type="number"
                                                min={1}
                                                value={item.quantity}
                                                name={`items[${index}].quantity`}
                                                onChange={e => {
                                                    const newQuantity = parseInt(e.target.value, 10);

                                                    setSelectedProducts(prev => {
                                                    const updated = [...prev];
                                                    updated[index].quantity = newQuantity;
                                                    return updated;
                                                    });
                                                }}
                                                />

                                                <input
                                                type="hidden"
                                                name={`items[${index}].productId`}
                                                value={item.product?.id ?? ""}
                                                />

                                                <input
                                                type="hidden"
                                                name={`items[${index}].description`}
                                                value={item.description}
                                                />
                                            </TableCell>

                                            <TableCell>
                                                <Input
                                                type="number"
                                                value={item.priceAtSale}
                                                step="0.01"
                                                name={`items[${index}].priceAtSale`}
                                                onChange={e => {
                                                    const newPrice = parseFloat(e.target.value);

                                                    setSelectedProducts(prev => {
                                                    const updated = [...prev];
                                                    updated[index].priceAtSale = newPrice;
                                                    return updated;
                                                    });
                                                }}
                                                />
                                            </TableCell>

                                            <TableCell>
                                                ${(item.quantity * item.priceAtSale).toFixed(2)}
                                            </TableCell>

                                            <TableCell>
                                                <Button
                                                variant="destructive"
                                                type="button"
                                                onClick={() => {
                                                    setSelectedProducts(prev =>
                                                    prev.filter((_, i) => i !== index)
                                                    );
                                                }}
                                                >
                                                Eliminar
                                                </Button>
                                            </TableCell>
                                            </TableRow>
                                        ))}
                                        </TableBody>
                                    </Table>
                                </div>
                                )}

                        </div>
                        <div className="mt-4 flex justify-between gap-10">
                            
                        <div className="flex justify-end">
                            <Label className="text-lg">Pago Recibido:</Label>
                            <Input
                            type="number"
                            value={cashReceived}
                            onChange={(e) => setCashReceived(e.target.value)}
                            name={fields.pay_received.name}
                            id={fields.pay_received.id}
                            />
                        </div>
                            <div className="flex justify-end">
                                <Button type="button"
                                onClick={handlePayment}>
                                    Pagar / Abonar
                                </Button>
                            </div>
                            {paymentMethod === "efectivo" && (
                                <div className="flex justify-end">
                                    <Label className="text-lg">Cambio:</Label>
                                    <span className="font-bold ml-2">
                                    ${changeAmount.toFixed(2)}
                                    </span>

                                    <input
                                    type="hidden"
                                    value={changeAmount}
                                    name={fields.change.name}
                                    id={fields.change.id}
                                    />
                                </div>
                                )}
                            <div className="flex justify-end">
                                <Label className="text-lg">Descuento:</Label>
                                <span className="font-bold ml-2">
                                    %{descuento}
                                </span>
                                <input type="hidden" value={descuento}
                                name="descuento" id="descuento"/>
                            </div>
                            <div className="flex justify-end">
                                <Label className="text-lg">Deuda pendiente:</Label>
                                <span className="font-bold ml-2">
                                    ${remainingDebt.toFixed(2)}
                                </span>
                                <input type="hidden" value={remainingDebt.toFixed(2)}
                                name="remainingDebt" id="remainingDebt"/>
                            </div>
                            <div className="flex justify-end">
                            <Label className="text-lg">Deuda pagada:</Label>
                            <span className="font-bold ml-2">
                                ${paidDebt.toFixed(2)}
                            </span>
                            <input
                                type="hidden"
                                value={paidDebt.toFixed(2)}
                                name="payDebt"
                                id="payDebt"
                            />
                            </div>
                            <div className="flex justify-end">
                                <Label className="text-lg">
                                    Subtotal de la orden:{" "}
                                    <span className="font-bold">
                                    ${selectedProducts.reduce((sum, item) => sum + item.quantity * item.priceAtSale, 0).toFixed(2)}
                                    </span>
                                </Label>
                            </div>
                            <div className="flex justify-end">
                                <Label className="text-lg">
                                    total de la orden:{" "}
                                    <span className="font-bold">
                                    ${calculateDiscountedSubtotal().toFixed(2)}
                                    </span>
                                </Label>
                            </div>
                        </div>
                            <input type="hidden" name="id" value={data.id}/>
                    </div>
                </CardContent>
                <CardFooter className="flex justify-between mt-5">
                <AddCustomProductForm
                    onAdd={(item) => {
                    setSelectedProducts(prev => [
                        ...prev,
                        {
                        product: null,
                        description: item.description,
                        quantity: item.quantity,
                        priceAtSale: item.priceAtSale,
                        }
                    ]);
                    }}
                />

                <SubmitButton text="Actualizar orden" />
                </CardFooter>
                </form>

            </Card>

            <Card>
            <CardHeader>
                <CardTitle>Productos</CardTitle>
                <CardDescription>
                    <div className="flex gap-3 mt-3">
                        <Input
                            placeholder="Buscar por Codigo de barras"
                            value={barcode}
                            onChange={e => setBarcode(e.target.value.trimStart())}
                        />
                        <Input
                            placeholder="Buscar por Nombre de Producto"
                            value={name}
                            onChange={e => setName(e.target.value.trimStart())}
                        />
                          <Input
                            placeholder="Buscar por localización"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            disabled={sessionInfo?.role === "vendor"}
                        />

                <select
                    value={selectedCategory}
                    onChange={e => setSelectedCategory(e.target.value)}
                    className="rounded border px-2 py-1 text-gray-900"
                >
                    <option value="">Todas las categorías</option>
                    {categories.map(category => (
                        <option key={category.id} value={category.id}>
                            {category.name}
                        </option>
                    ))}
                </select>

                        <select
                        value=""
                        onChange={(e) => {
                            const value = e.target.value;

                            if (
                            value &&
                            !compatibility.includes(value)
                            ) {
                            setCompatibility([
                                ...compatibility,
                                value,
                            ]);
                            }
                        }}
                        className="border rounded px-2 py-1"
                        >
                        <option value="">
                            Selecciona una compatibilidad
                        </option>

                        {BRAND_OPTIONS.map((option) => (
                            <option
                            key={option}
                            value={option}
                            disabled={compatibility.includes(option)}
                            >
                            {option}
                            </option>
                        ))}
                        </select>
                        </div>
                        <div className="flex gap-2 flex-wrap">
                            {compatibility.map(c => (
                            <Button
                                key={c}
                                variant="secondary"
                                onClick={() => setCompatibility(prev => prev.filter(x => x !== c))}
                            >
                                {c} ✕
                            </Button>
                            ))}
                    </div>
                    
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Imagen</TableHead>
                            <TableHead className="w-[200px]">Nombre</TableHead>
                            <TableHead>Codigo de barras</TableHead>
                            <TableHead className="w-[200px]">Compatibilidad</TableHead>
                            <TableHead>Marca</TableHead>
                            <TableHead>Ubicacion</TableHead>
                            <TableHead className="w-[200px]">Notas</TableHead>
                            <TableHead>Stock</TableHead>
                            <TableHead>Precio de venta</TableHead>
                            <TableHead className="text-right">Acciones</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {products.map((product) => (
                            <TableRow key={product.id}>
                                <TableCell><Image alt="Imagen del producto" src={product.images[0]} width={64} height={64} className="rounded-md object-cover h-16 w-16"/></TableCell>
                                <TableCell className="max-w-[200px] whitespace-normal break-words">{product.name}</TableCell>
                                <TableCell>{product.barcode}</TableCell>
                                <TableCell className="max-w-[200px] whitespace-normal break-words">{product.compatibility.join(', ')}</TableCell>
                                <TableCell>{product.brand}</TableCell>
                                <TableCell>{product.location}</TableCell>
                                <TableCell className="max-w-[200px] whitespace-normal break-words">{product.notes}</TableCell>
                                <TableCell>{product.stock}</TableCell>
                                <TableCell>{product.sellprice}</TableCell>
                                <TableCell className="text-right">
                                    <Button
                                        onClick={() => {
                                            const exists = selectedProducts.some(item => item.product?.id === product.id);
                                            if (!exists) {
                                            setSelectedProducts(prev => [
                                                ...prev,
                                                {
                                                product,
                                                description: product.name,
                                                quantity: 1,
                                                priceAtSale: product.sellprice, // default to current sell price
                                                },
                                            ]);
                                            }
                                        }}
                                        >
                                        Agregar producto a orden
                                        </Button>
                                        </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
        </div>
    )
}