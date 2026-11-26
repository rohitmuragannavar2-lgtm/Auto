package com.autosphere.controller;
import org.springframework.web.bind.annotation.*;import java.util.*;
@RestController @RequestMapping("/api/models")
public class ModelController{
 private final List<Map<String,Object>> models=List.of(
  model("toyota-camry","Toyota","Camry","Luxury Vehicles",208,"7.8 sec","FWD","Hybrid"),
  model("honda-city","Honda","City","Sedan",119,"10.5 sec","FWD","Petrol"),
  model("hyundai-creta","Hyundai","Creta","SUV",158,"9.5 sec","FWD","Petrol"),
  model("kia-seltos","Kia","Seltos","SUV",158,"9.7 sec","FWD","Petrol"),
  model("tata-nexon-ev","Tata","Nexon EV","Electric Vehicles",143,"8.9 sec","FWD","Electric"),
  model("mahindra-xuv700","Mahindra","XUV700","SUV",197,"8.5 sec","FWD/AWD","Petrol/Diesel"),
  model("maruti-grand-vitara","Maruti Suzuki","Grand Vitara","SUV",114,"11.0 sec","FWD/AWD","Hybrid"),
  model("volkswagen-virtus","Volkswagen","Virtus","Sedan",148,"8.9 sec","FWD","Petrol"),
  model("skoda-kushaq","Skoda","Kushaq","SUV",148,"8.6 sec","FWD","Petrol"),
  model("mercedes-c-class","Mercedes-Benz","C-Class","Luxury Vehicles",201,"7.1 sec","RWD","Petrol")
 );
 private static Map<String,Object> model(String slug,String make,String name,String category,int hp,String accel,String drive,String power){return Map.of("slug",slug,"make",make,"name",name,"category",category,"horsepower",hp,"acceleration",accel,"drivetrain",drive,"powertrain",power);}
 @GetMapping public List<Map<String,Object>> all(){return models;}
 @GetMapping("/{slug}") public Map<String,Object> one(@PathVariable String slug){return models.stream().filter(m->m.get("slug").equals(slug)).findFirst().orElseThrow(()->new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND,"Model not found"));}
}
