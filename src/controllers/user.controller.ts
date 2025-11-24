import { Request, Response } from "express";
import { UserService } from "../services/user.service";
//create service instance
const svc = new UserService();

export class UserController {
  //user lists
  static async list(req: Request, res: Response) {
    
    const page = Number(req.query.page || 1);
    const size = Number(req.query.size || 10);
    const q = req.query.q ? String(req.query.q) : undefined;
    const result = await svc.list(page, size, q);
    res.json(result);
  }

  static async get(req: Request, res: Response) {
    const id = Number(req.params.id);
    const user = await svc.getById(id);
    if (!user) return res.status(404).json({ message: "Not found" });
    res.json(user);
  }

  static async create(req: Request, res: Response) {
    const payload = req.body;
    const created = await svc.create(payload);
    res.status(201).json(created);
  }

  static async update(req: Request, res: Response) {
    const id = Number(req.params.id);
    const updated = await svc.update(id, req.body);
    if (!updated) return res.status(404).json({ message: "Not found" });
    res.json(updated);
  }

  static async delete(req: Request, res: Response) {
    const id = Number(req.params.id);
    const ok = await svc.delete(id);
    if (!ok) return res.status(404).json({ message: "Not found" });
    res.json({ message: "deleted" });
  }
}
