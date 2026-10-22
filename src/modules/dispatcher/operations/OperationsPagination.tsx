import TablePagination from "../../../shared/ui/TablePagination";
export default function OperationsPagination(props: {page:number;total:number;totalPages:number;pending:boolean;onChange:(page:number)=>void;maxPage?:number;pageSize?:number}) {
 return <TablePagination {...props} pageSize={props.pageSize ?? 25} />;
}
