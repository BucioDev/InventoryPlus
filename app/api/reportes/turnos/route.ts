
import prisma from "@/app/lib/prisma";
import { NextResponse } from "next/server";
import { Status } from "@/lib/generated/prisma";
import { getTijuanaDateString, tijuanaDateToUTC } from "@/app/lib/dateUtils";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");
    const selectedUser = searchParams.get("user") || "all";

    if (!startDateParam || !endDateParam) {
      return NextResponse.json(
        { error: "Se requiere fecha de inicio y fecha final" },
        { status: 400 }
      );
    }
    const start = tijuanaDateToUTC(startDateParam, "00:00:00");
    const end = tijuanaDateToUTC(endDateParam, "23:59:59");

    if (
      isNaN(start.getTime()) ||
      isNaN(end.getTime()) ||
      start > end
    ) {
      return NextResponse.json(
        { error: "Periodo de fechas inválido" },
        { status: 400 }
      );
    }

    // 1. Get shifts within the selected period
    const shifts = await prisma.shift.findMany({
      where: {
        startTime: {
          gte: start,
          lte: end,
        },
        ...(selectedUser !== "all"
          ? { userID: selectedUser }
          : {}),
      },
      select: {
        id: true,
        userID: true,
        startTime: true,
        endTime: true,
      },
      orderBy: {
        startTime: "asc",
      },
    });

    const userIds = [...new Set(shifts.map(s => s.userID))];

    // 2. Get user names
    const users = await prisma.user.findMany({
      where: {
        id: { in: userIds },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
      },
    });

    const userMap = new Map(
      users.map(user => [
        user.id,
        `${user.firstName} ${user.lastName ?? ""}`.trim(),
      ])
    );

    // 3. Get completed orders for those users
    const orders = userIds.length
      ? await prisma.order.findMany({
          where: {
            userID: { in: userIds },
            status: Status.completada,
            sellDate: {
              gte: start,
              lte: end,
            },
          },
          select: {
            id: true,
            userID: true,
            nickname: true,
            total: true,
            sellDate: true,
            paymentmethod: true,
            items: {
              select: {
                id: true,
                description: true,
                quantity: true,
                priceAtSale: true,
                product: {
                  select: {
                    name: true,
                    barcode: true,
                  },
                },
              },
            },
          },
          orderBy: {
            sellDate: "asc",
          },
        })
      : [];

    // 4. Group shifts by date and user
    const dateMap = new Map<string, any>();

    for (const shift of shifts) {
      const shiftDate = getTijuanaDateString(shift.startTime);

      if (!dateMap.has(shiftDate)) {
        dateMap.set(shiftDate, new Map());
      }

      const userMapForDate = dateMap.get(shiftDate);

      if (!userMapForDate.has(shift.userID)) {
        userMapForDate.set(shift.userID, {
          userId: shift.userID,
          user: userMap.get(shift.userID) ?? shift.userID,
          shifts: [],
        });
      }

      // An open shift is considered active until now
      const shiftEnd = shift.endTime ?? new Date();

      // 5. Match sales to this specific shift
      const shiftOrders = orders.filter(order =>
        order.userID === shift.userID &&
        order.sellDate &&
        order.sellDate >= shift.startTime &&
        order.sellDate <= shiftEnd
      );

      const totalSales = shiftOrders.reduce(
        (sum, order) => sum + order.total,
        0
      );

      userMapForDate.get(shift.userID).shifts.push({
        shiftId: shift.id,
        startTime: shift.startTime,
        endTime: shift.endTime,
        totalSales,
        totalOrders: shiftOrders.length,
        breakdown: shiftOrders.map(order => ({
          id: order.id,
          nickname: order.nickname,
          date: order.sellDate,
          total: order.total,
          paymentmethod: order.paymentmethod,
          items: order.items.map(item => ({
            id: item.id,
            description:
              item.description ??
              item.product?.name ??
              "Producto sin nombre",
            barcode: item.product?.barcode ?? "N/A",
            quantity: item.quantity,
            priceAtSale: item.priceAtSale,
            subtotal: item.quantity * item.priceAtSale,
          })),
        })),
      });
    }

    // 6. Format response
    const report = Array.from(dateMap.entries()).map(
      ([date, usersForDate]) => {
        const users = Array.from(usersForDate.values());

        return {
          date,
          users: users.map((user: any) => ({
            ...user,
            totalSales: user.shifts.reduce(
              (sum: number, shift: any) =>
                sum + shift.totalSales,
              0
            ),
            totalOrders: user.shifts.reduce(
              (sum: number, shift: any) =>
                sum + shift.totalOrders,
              0
            ),
          })),
          totalSales: users.reduce(
            (sum: number, user: any) =>
              sum + user.shifts.reduce(
                (shiftSum: number, shift: any) =>
                  shiftSum + shift.totalSales,
                0
              ),
            0
          ),
        };
      }
    );

    console.log(
        "Server timezone:",
        Intl.DateTimeFormat().resolvedOptions().timeZone
      );
      
      console.log("Current server time:", new Date().toString());
      console.log("Current UTC time:", new Date().toISOString());

    return NextResponse.json(report);

  } catch (error) {
    console.error("Error generating shift report:", error);

    return NextResponse.json(
      { error: "Error al generar reporte de turnos" },
      { status: 500 }
    );
  }
}
