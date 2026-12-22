import { describe, expect, it } from "vitest";

import { bookingAccountSchema, findRepeatBooking, repeatBookingMessage } from "@/lib/booking-account";

const group = "11111111-1111-4111-8111-111111111111";
const mine = [
  { group_session_id: group, booking_date: null, status: "new", participant_count: 2 },
  { group_session_id: null, booking_date: "2027-01-15", status: "confirmed", participant_count: 1 },
  { group_session_id: null, booking_date: "2027-01-20", status: "cancelled", participant_count: 1 },
];

describe("Повторная запись", () => {
  it("замечает, что человек уже записан в эту группу", () => {
    const repeat = findRepeatBooking(mine, { groupSessionId: group, bookingDate: "" });
    expect(repeat).toEqual({ kind: "group", seats: 2 });
    expect(repeatBookingMessage(repeat!)).toContain("Вы уже записаны в эту группу");
  });

  it("замечает, что человек уже записан на эту дату", () => {
    expect(findRepeatBooking(mine, { groupSessionId: "", bookingDate: "2027-01-15" })).toEqual({ kind: "date" });
  });

  it("не считает отменённую запись и другие даты", () => {
    expect(findRepeatBooking(mine, { groupSessionId: "", bookingDate: "2027-01-20" })).toBeNull();
    expect(findRepeatBooking(mine, { groupSessionId: "", bookingDate: "2027-02-01" })).toBeNull();
    expect(findRepeatBooking(mine, { groupSessionId: "", bookingDate: "" })).toBeNull();
  });
});

describe("Кабинет в заявке", () => {
  it("требует почту и пароль не короче 8 символов", () => {
    expect(bookingAccountSchema.safeParse({ email: "anna@example.com", password: "12345678" }).success).toBe(true);
    expect(bookingAccountSchema.safeParse({ email: "anna@example.com", password: "1234567" }).success).toBe(false);
    expect(bookingAccountSchema.safeParse({ email: "не почта", password: "12345678" }).success).toBe(false);
  });
});
